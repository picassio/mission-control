#!/usr/bin/env bun
/**
 * Sync Agent Skills to OpenClaw
 *
 * Reads skill assignments from Mission Control DB and updates
 * OpenClaw config with per-agent tool restrictions.
 *
 * Usage:
 *   bun run scripts/sync-agent-skills.ts
 *   bun run scripts/sync-agent-skills.ts --dry-run
 */

import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const OPENCLAW_CONFIG = path.join(
  process.env.HOME || "~",
  ".openclaw",
  "openclaw.json"
);

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const dryRun = process.argv.includes("--dry-run");

interface OpenClawConfig {
  agents?: {
    defaults?: Record<string, unknown>;
    list?: Array<{
      id: string;
      default?: boolean;
      workspace: string;
      tools?: {
        profile?: "minimal" | "coding" | "messaging" | "full";
        allow?: string[];
        alsoAllow?: string[];
        deny?: string[];
      };
    }>;
  };
  [key: string]: unknown;
}

interface DBAgent {
  id: string;
  name: string;
  skills: string[] | null;
}

function readOpenClawConfig(): OpenClawConfig {
  try {
    const content = fs.readFileSync(OPENCLAW_CONFIG, "utf-8");
    return JSON.parse(content);
  } catch (error) {
    console.error("❌ Failed to read OpenClaw config:", error);
    process.exit(1);
  }
}

function writeOpenClawConfig(config: OpenClawConfig): void {
  if (dryRun) {
    console.log("\n📝 [DRY RUN] Would write config:");
    console.log(JSON.stringify(config.agents?.list?.map(a => ({
      id: a.id,
      tools: a.tools
    })), null, 2));
    return;
  }
  
  // Backup first
  const backupPath = `${OPENCLAW_CONFIG}.backup-${Date.now()}`;
  fs.copyFileSync(OPENCLAW_CONFIG, backupPath);
  console.log(`📦 Backed up config to: ${backupPath}`);
  
  fs.writeFileSync(OPENCLAW_CONFIG, JSON.stringify(config, null, 2));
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
    const deniedSkills = allSkills.filter((s) => !dbSkills.includes(s));

    // Configure tools for this agent
    // Default to "coding" profile which includes exec tool for running mc commands
    const toolsConfig: NonNullable<typeof openclawAgents[0]["tools"]> = {
      profile: "coding" as const,
    };

    // If agent doesn't have all skills, add deny list
    if (deniedSkills.length > 0 && deniedSkills.length < allSkills.length) {
      toolsConfig.deny = deniedSkills;
    }
    
    // If agent has very few skills, use allow instead
    // Use "coding" profile so agents have exec tool to run mc commands
    if (dbSkills.length < allSkills.length / 2) {
      delete toolsConfig.deny;
      toolsConfig.profile = "coding" as const;
      toolsConfig.alsoAllow = dbSkills;
    }

    // Update the agent
    const oldTools = openclawAgents[ocAgentIndex].tools;
    openclawAgents[ocAgentIndex].tools = toolsConfig;

    const hasChanged = JSON.stringify(oldTools) !== JSON.stringify(toolsConfig);
    if (hasChanged) {
      updated++;
      console.log(`✏️  ${dbAgent.name}:`);
      console.log(`   Skills: ${dbSkills.join(", ")}`);
      if (toolsConfig.deny) {
        console.log(`   Denied: ${toolsConfig.deny.length} skills`);
      }
      if (toolsConfig.alsoAllow) {
        console.log(`   Profile: ${toolsConfig.profile} + ${toolsConfig.alsoAllow.length} skills`);
      }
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
