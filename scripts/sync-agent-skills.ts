#!/usr/bin/env bun
/**
 * Sync Agent Skills to OpenClaw
 *
 * Reads skill assignments from Mission Control DB and updates
 * OpenClaw config. Skills in the database are for:
 * - Documentation (what each agent is designed to do)
 * - UI display (show skills in Mission Control)
 * - Agent guidance (SOUL.md references these skills)
 *
 * NOTE: We use tools.allow=["*"] for all agents because:
 * - OpenClaw "skills" are knowledge files, not permissions
 * - Agents need "exec" tool to run mc CLI commands
 * - Tool profiles (minimal, coding, full) don't include exec
 *
 * Usage:
 *   bun run scripts/sync-agent-skills.ts
 *   bun run scripts/sync-agent-skills.ts --dry-run
 */

import * as fs from "fs";
import * as path from "path";

import { createServiceClient } from "./shared/supabase";
import {
  readConfig,
  writeConfig,
  OPENCLAW_CONFIG,
} from "./shared/openclaw";

const supabase = createServiceClient();
const dryRun = process.argv.includes("--dry-run");

interface DBAgent {
  id: string;
  name: string;
  skills: string[] | null;
}

function readOpenClawConfig() {
  return readConfig();
}

function writeOpenClawConfig(config: ReturnType<typeof readConfig>): void {
  if (dryRun) {
    console.log("\n📝 [DRY RUN] Would write config:");
    console.log(JSON.stringify(config.agents?.list?.map((a: Record<string, unknown>) => ({
      id: a.id,
      tools: a.tools
    })), null, 2));
    return;
  }
  
  // Backup first
  const backupPath = `${OPENCLAW_CONFIG}.backup-${Date.now()}`;
  fs.copyFileSync(OPENCLAW_CONFIG, backupPath);
  console.log(`📦 Backed up config to: ${backupPath}`);
  
  writeConfig(config);
  console.log(`✅ Updated: ${OPENCLAW_CONFIG}`);
}

async function getAgentsFromDB(): Promise<DBAgent[]> {
  const { data, error } = await supabase
    .from("agents")
    .select("id, name, skills")
    .order("name");

  if (error) {
    console.error("❌ Failed to fetch agents:", error);
    process.exit(1);
  }

  return data || [];
}

async function getAllSkills(): Promise<string[]> {
  const { data, error } = await supabase
    .from("skills")
    .select("name")
    .eq("enabled", true);

  if (error) {
    console.error("❌ Failed to fetch skills:", error);
    return [];
  }

  return data?.map((s) => s.name) || [];
}

async function main() {
  console.log("🔄 Syncing Agent Skills to OpenClaw\n");
  
  if (dryRun) {
    console.log("🏃 Running in DRY RUN mode - no changes will be made\n");
  }

  // Get agents from DB
  const dbAgents = await getAgentsFromDB();
  console.log(`📊 Found ${dbAgents.length} agents in Mission Control\n`);

  // Get all available skills
  const allSkills = await getAllSkills();
  console.log(`🛠️  ${allSkills.length} skills available\n`);

  // Read OpenClaw config
  const config = readOpenClawConfig();
  const openclawAgents = config.agents?.list || [];
  console.log(`🦞 Found ${openclawAgents.length} agents in OpenClaw\n`);

  // Update each agent
  let updated = 0;
  for (const dbAgent of dbAgents) {
    const agentId = dbAgent.name.toLowerCase();
    const ocAgentIndex = openclawAgents.findIndex(
      (a) => a.id.toLowerCase() === agentId
    );

    if (ocAgentIndex === -1) {
      console.log(`⚠️  ${dbAgent.name}: Not found in OpenClaw, skipping`);
      continue;
    }

    const dbSkills = dbAgent.skills || ["mission-control"];

    // Configure tools for this agent
    // Use profile: "full" to grant all tools including exec (needed for mc CLI)
    // Note: allow: ["*"] doesn't work - OpenClaw ignores unknown entries
    // Skills are tracked in the database but don't restrict OpenClaw tools
    const toolsConfig: NonNullable<typeof openclawAgents[0]["tools"]> = {
      profile: "full" as const,
    };

    // Update the agent
    const oldTools = openclawAgents[ocAgentIndex].tools;
    openclawAgents[ocAgentIndex].tools = toolsConfig;

    const hasChanged = JSON.stringify(oldTools) !== JSON.stringify(toolsConfig);
    if (hasChanged) {
      updated++;
      console.log(`✏️  ${dbAgent.name}: tools.allow=["*"], skills=${dbSkills.join(", ")}`);
    } else {
      console.log(`✓  ${dbAgent.name}: No changes`);
    }
  }

  // Write config
  if (updated > 0) {
    config.agents = config.agents || {};
    config.agents.list = openclawAgents;
    writeOpenClawConfig(config);
    console.log(`\n✅ Updated ${updated} agents`);
    
    if (!dryRun) {
      console.log("\n⚠️  Restart OpenClaw gateway to apply changes:");
      console.log("   systemctl --user restart openclaw-gateway");
    }
  } else {
    console.log("\n✓ No changes needed");
  }
}

main().catch(console.error);
