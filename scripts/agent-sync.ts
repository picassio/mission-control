#!/usr/bin/env bun
/**
 * Agent Sync Service
 *
 * Syncs agents between Mission Control database and OpenClaw configuration.
 *
 * Usage:
 *   bun run scripts/agent-sync.ts sync          # Sync DB → OpenClaw
 *   bun run scripts/agent-sync.ts create <name> # Create agent in both
 *   bun run scripts/agent-sync.ts delete <name> # Delete from both
 *   bun run scripts/agent-sync.ts list          # List agents from both sources
 */

import { createClient } from "@supabase/supabase-js";
import { exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs";
import * as path from "path";

const execAsync = promisify(exec);

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const OPENCLAW_CONFIG = path.join(
  process.env.HOME || "~",
  ".openclaw",
  "openclaw.json",
);
const AGENTS_DIR = path.join(process.cwd(), "agents");

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

interface OpenClawConfig {
  agents?: {
    defaults?: Record<string, unknown>;
    list?: Array<{
      id: string;
      default?: boolean;
      workspace: string;
    }>;
  };
  [key: string]: unknown;
}

interface DBAgent {
  id: string;
  name: string;
  role: string;
  description: string;
  soul: string | null;
  skills: string[];
  model_config: { primary: string };
  is_default: boolean;
  heartbeat_interval: number;
}

// ==================== OpenClaw Config ====================

function readOpenClawConfig(): OpenClawConfig {
  try {
    const content = fs.readFileSync(OPENCLAW_CONFIG, "utf-8");
    return JSON.parse(content);
  } catch {
    console.error("❌ Failed to read OpenClaw config");
    return {};
  }
}

function writeOpenClawConfig(config: OpenClawConfig): void {
  fs.writeFileSync(OPENCLAW_CONFIG, JSON.stringify(config, null, 2));
}

function getOpenClawAgents(): string[] {
  const config = readOpenClawConfig();
  return config.agents?.list?.map((a) => a.id) || [];
}

// ==================== Workspace ====================

function createWorkspace(agentName: string, soul?: string): string {
  const workspacePath = path.join(AGENTS_DIR, agentName.toLowerCase());

  // Create directories
  fs.mkdirSync(path.join(workspacePath, "memory", "daily"), {
    recursive: true,
  });

  // Create/link HEARTBEAT.md
  const heartbeatPath = path.join(workspacePath, "HEARTBEAT.md");
  if (!fs.existsSync(heartbeatPath)) {
    // Symlink to shared HEARTBEAT.md
    const sharedHeartbeat = path.join(AGENTS_DIR, "HEARTBEAT.md");
    if (fs.existsSync(sharedHeartbeat)) {
      fs.symlinkSync("../HEARTBEAT.md", heartbeatPath);
    }
  }

  // Create SOUL.md
  const soulPath = path.join(workspacePath, "SOUL.md");
  const soulContent =
    soul ||
    `# ${agentName}

## Personality
You are ${agentName}, an AI agent in the Mission Control system.

## Responsibilities
- Complete assigned tasks efficiently
- Collaborate with other agents
- Report progress and blockers

## Communication Style
Professional, clear, and concise.
`;
  fs.writeFileSync(soulPath, soulContent);

  // Create WORKING.md
  const workingPath = path.join(workspacePath, "memory", "WORKING.md");
  if (!fs.existsSync(workingPath)) {
    fs.writeFileSync(
      workingPath,
      `# Current State

**Status**: Idle
**Last Update**: ${new Date().toISOString()}

## Active Task
None

## Blockers
None

## Next Steps
Awaiting assignment
`,
    );
  }

  // Create MEMORY.md
  const memoryPath = path.join(workspacePath, "memory", "MEMORY.md");
  if (!fs.existsSync(memoryPath)) {
    fs.writeFileSync(
      memoryPath,
      `# Long-Term Memory

## Key Learnings
- (none yet)

## Important Decisions
- (none yet)
`,
    );
  }

  return workspacePath;
}

function archiveWorkspace(agentName: string): void {
  const workspacePath = path.join(AGENTS_DIR, agentName.toLowerCase());
  const archivePath = path.join(
    AGENTS_DIR,
    `.archived-${agentName.toLowerCase()}-${Date.now()}`,
  );

  if (fs.existsSync(workspacePath)) {
    fs.renameSync(workspacePath, archivePath);
    console.log(`   📦 Archived workspace to ${archivePath}`);
  }
}

// ==================== Sync Functions ====================

async function addToOpenClaw(agent: DBAgent): Promise<void> {
  const config = readOpenClawConfig();

  if (!config.agents) {
    config.agents = { list: [] };
  }
  if (!config.agents.list) {
    config.agents.list = [];
  }

  const agentId = agent.name.toLowerCase();
  const exists = config.agents.list.some((a) => a.id === agentId);

  if (exists) {
    console.log(`   ⏭️  ${agent.name} already in OpenClaw config`);
    return;
  }

  // Create workspace
  const workspacePath = createWorkspace(agent.name, agent.soul || undefined);

  // Add to config
  config.agents.list.push({
    id: agentId,
    default: agent.is_default,
    workspace: workspacePath,
  });

  // If this is default, unset others
  if (agent.is_default) {
    config.agents.list.forEach((a) => {
      if (a.id !== agentId) {
        a.default = false;
      }
    });
  }

  writeOpenClawConfig(config);
  console.log(`   ✅ Added ${agent.name} to OpenClaw config`);
}

async function removeFromOpenClaw(agentName: string): Promise<void> {
  const config = readOpenClawConfig();
  const agentId = agentName.toLowerCase();

  if (!config.agents?.list) return;

  const index = config.agents.list.findIndex((a) => a.id === agentId);
  if (index === -1) {
    console.log(`   ⏭️  ${agentName} not in OpenClaw config`);
    return;
  }

  config.agents.list.splice(index, 1);
  writeOpenClawConfig(config);

  // Archive workspace
  archiveWorkspace(agentName);

  console.log(`   ✅ Removed ${agentName} from OpenClaw config`);
}

async function syncAgentsToOpenClaw(): Promise<void> {
  console.log("🔄 Syncing agents from DB to OpenClaw...\n");

  // Get agents from DB
  const { data: dbAgents, error } = await supabase
    .from("agents")
    .select(
      "id, name, role, description, soul, skills, model_config, is_default, heartbeat_interval",
    );

  if (error) {
    console.error("❌ Failed to fetch agents from DB:", error.message);
    return;
  }

  // Get agents from OpenClaw
  const openclawAgents = getOpenClawAgents();

  console.log(`📊 Found ${dbAgents?.length || 0} agents in DB`);
  console.log(`📊 Found ${openclawAgents.length} agents in OpenClaw\n`);

  // Sync each DB agent to OpenClaw
  for (const agent of dbAgents || []) {
    console.log(`🤖 ${agent.name}:`);
    await addToOpenClaw(agent as DBAgent);
  }

  // Reload gateway
  console.log("\n🔄 Reloading OpenClaw gateway...");
  try {
    await execAsync("openclaw gateway reload", { timeout: 10000 });
    console.log("   ✅ Gateway reloaded");
  } catch {
    console.log("   ⚠️  Gateway reload failed (may need manual restart)");
  }
}

async function createAgent(name: string): Promise<void> {
  console.log(`\n🆕 Creating agent: ${name}\n`);

  // Check if already exists in DB
  const { data: existing } = await supabase
    .from("agents")
    .select("id")
    .ilike("name", name)
    .single();

  if (existing) {
    console.log("❌ Agent already exists in database");
    return;
  }

  // Create in DB
  const { data: agent, error } = await supabase
    .from("agents")
    .insert({
      name: name,
      role: "Agent",
      description: `${name} - AI Agent`,
      status: "idle",
      level: "specialist",
      session_key: `agent_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`,
      avatar_emoji: "🤖",
      color: `#${Math.floor(Math.random() * 16777215).toString(16)}`,
      specialties: [],
      heartbeat_cron_offset: Math.floor(Math.random() * 60),
      soul: null,
      skills: ["mission-control"],
      model_config: { primary: "kimi-coding/k2p5" },
      is_default: false,
      heartbeat_interval: 900,
      metadata: {},
    })
    .select()
    .single();

  if (error) {
    console.error("❌ Failed to create agent in DB:", error.message);
    return;
  }

  console.log(`✅ Created in database: ${agent.name} (${agent.id})`);

  // Add to OpenClaw
  await addToOpenClaw(agent as DBAgent);

  // Reload gateway
  console.log("\n🔄 Reloading OpenClaw gateway...");
  try {
    await execAsync("openclaw gateway reload", { timeout: 10000 });
    console.log("   ✅ Gateway reloaded");
  } catch {
    console.log("   ⚠️  Gateway reload failed (may need manual restart)");
  }

  console.log(`\n🎉 Agent ${name} created successfully!`);
}

async function deleteAgent(name: string): Promise<void> {
  console.log(`\n🗑️  Deleting agent: ${name}\n`);

  // Get agent from DB
  const { data: agent } = await supabase
    .from("agents")
    .select("id, name")
    .ilike("name", name)
    .single();

  if (!agent) {
    console.log("⚠️  Agent not found in database");
  } else {
    // Delete from DB
    const { error } = await supabase.from("agents").delete().eq("id", agent.id);

    if (error) {
      console.error("❌ Failed to delete from DB:", error.message);
    } else {
      console.log(`✅ Deleted from database: ${agent.name}`);
    }
  }

  // Remove from OpenClaw
  await removeFromOpenClaw(name);

  // Reload gateway
  console.log("\n🔄 Reloading OpenClaw gateway...");
  try {
    await execAsync("openclaw gateway reload", { timeout: 10000 });
    console.log("   ✅ Gateway reloaded");
  } catch {
    console.log("   ⚠️  Gateway reload failed (may need manual restart)");
  }

  console.log(`\n🎉 Agent ${name} deleted!`);
}

async function listAgents(): Promise<void> {
  console.log("\n📋 Agent List\n");

  // Get from DB
  const { data: dbAgents } = await supabase
    .from("agents")
    .select("name, status, is_default")
    .order("name");

  // Get from OpenClaw
  const openclawAgents = getOpenClawAgents();

  console.log("Database:");
  for (const agent of dbAgents || []) {
    const inOC = openclawAgents.includes(agent.name.toLowerCase());
    const status = agent.status.toUpperCase().padEnd(8);
    const def = agent.is_default ? "⭐" : "  ";
    const sync = inOC ? "✅" : "❌";
    console.log(`  ${def} [${status}] ${agent.name} ${sync}`);
  }

  console.log("\nOpenClaw config:");
  for (const agentId of openclawAgents) {
    const inDB = dbAgents?.some((a) => a.name.toLowerCase() === agentId);
    const sync = inDB ? "✅" : "❌";
    console.log(`  ${agentId} ${sync}`);
  }

  console.log("\n✅ = synced, ❌ = not synced, ⭐ = default");
}

// ==================== Main ====================

async function main() {
  const command = process.argv[2];
  const arg = process.argv[3];

  switch (command) {
    case "sync":
      await syncAgentsToOpenClaw();
      break;
    case "create":
      if (!arg) {
        console.error("Usage: agent-sync.ts create <name>");
        process.exit(1);
      }
      await createAgent(arg);
      break;
    case "delete":
      if (!arg) {
        console.error("Usage: agent-sync.ts delete <name>");
        process.exit(1);
      }
      await deleteAgent(arg);
      break;
    case "list":
      await listAgents();
      break;
    default:
      console.log(`
Agent Sync - Sync agents between Mission Control and OpenClaw

Usage:
  bun run scripts/agent-sync.ts sync          # Sync all DB agents → OpenClaw
  bun run scripts/agent-sync.ts create <name> # Create agent in both systems
  bun run scripts/agent-sync.ts delete <name> # Delete from both systems
  bun run scripts/agent-sync.ts list          # List agents from both sources
`);
  }
}

main().catch(console.error);
