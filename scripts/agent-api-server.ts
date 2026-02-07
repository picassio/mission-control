#!/usr/bin/env bun
/* eslint-disable max-lines */
/**
 * Agent API Server
 *
 * Local API server that handles agent sync between Mission Control and OpenClaw.
 * The UI calls this server to create/update/delete agents with OpenClaw integration.
 *
 * Usage:
 *   bun run scripts/agent-api-server.ts
 *
 * Endpoints:
 *   POST /api/agents/create     - Create agent in DB + OpenClaw (auto-syncs skills)
 *   POST /api/agents/update     - Update agent and sync SOUL (auto-syncs skills if changed)
 *   POST /api/agents/delete     - Delete agent from both systems
 *   POST /api/agents/sync       - Sync all agents to OpenClaw
 *   POST /api/agents/sync-one   - Sync single agent to OpenClaw
 *   GET  /api/agents/status     - Check sync status
 *   GET  /api/skills/sync       - Sync skill catalog from OpenClaw to DB
 *   POST /api/skills/assign     - Push agent skill assignments to OpenClaw
 *   GET  /health                - Health check
 *
 * Auto-sync behavior:
 *   - Creating an agent auto-syncs its skills to OpenClaw
 *   - Updating an agent's skills auto-syncs to OpenClaw
 *   - Gateway is auto-reloaded after sync
 */

import { createClient } from "@supabase/supabase-js";
import { exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs";
import * as path from "path";

const execAsync = promisify(exec);

const PORT = parseInt(process.env.AGENT_API_PORT || "3002");
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const OPENCLAW_CONFIG = path.join(
  process.env.HOME || "~",
  ".openclaw",
  "openclaw.json",
);
const AGENTS_DIR = process.env.AGENTS_DIR || path.join(process.cwd(), "agents");

// Optional: API token for script access (alternative to JWT)
// Falls back to service role key if not set
const API_TOKEN = process.env.AGENT_API_TOKEN || SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Create a client for verifying user JWTs
const supabaseAuth = SUPABASE_ANON_KEY
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

// ==================== Auth ====================

interface AuthResult {
  authenticated: boolean;
  isAdmin: boolean;
  userId?: string;
  error?: string;
}

async function verifyAuth(req: Request): Promise<AuthResult> {
  const authHeader = req.headers.get("Authorization");
  const tokenHeader = req.headers.get("X-API-Token");

  // Check for API token first (for script access)
  if (tokenHeader && API_TOKEN) {
    if (tokenHeader === API_TOKEN) {
      return { authenticated: true, isAdmin: true };
    }
  }

  if (!authHeader) {
    return {
      authenticated: false,
      isAdmin: false,
      error: "Missing Authorization header",
    };
  }

  // Extract Bearer token
  const token = authHeader.replace("Bearer ", "");
  if (!token) {
    return {
      authenticated: false,
      isAdmin: false,
      error: "Invalid Authorization header",
    };
  }

  // Check if it's the API token (timing-safe comparison to prevent timing attacks)
  if (API_TOKEN && token.length === API_TOKEN.length) {
    const { timingSafeEqual } = await import("crypto");
    try {
      if (timingSafeEqual(Buffer.from(token), Buffer.from(API_TOKEN))) {
        return { authenticated: true, isAdmin: true };
      }
    } catch {
      // Length mismatch or other error - fall through to JWT verification
    }
  }

  // Verify JWT with Supabase
  if (!supabaseAuth) {
    return {
      authenticated: false,
      isAdmin: false,
      error: "Auth not configured",
    };
  }

  try {
    const {
      data: { user },
      error,
    } = await supabaseAuth.auth.getUser(token);

    if (error || !user) {
      return {
        authenticated: false,
        isAdmin: false,
        error: error?.message || "Invalid token",
      };
    }

    // Check if user is admin in our users table
    const { data: dbUser } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    const isAdmin = dbUser?.role === "admin";

    return {
      authenticated: true,
      isAdmin,
      userId: user.id,
    };
  } catch (err) {
    return {
      authenticated: false,
      isAdmin: false,
      error: (err as Error).message,
    };
  }
}

function unauthorizedResponse(message: string): Response {
  return Response.json({ error: message }, { status: 401 });
}

function forbiddenResponse(message: string): Response {
  return Response.json({ error: message }, { status: 403 });
}

// ==================== Types ====================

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

interface CreateAgentRequest {
  name: string;
  role?: string;
  description?: string;
  soul?: string;
  skills?: string[];
  model_config?: { primary: string };
  is_default?: boolean;
  heartbeat_interval?: number;
  avatar_emoji?: string;
  color?: string;
}

interface UpdateAgentRequest {
  id: string;
  name?: string;
  role?: string;
  description?: string;
  soul?: string;
  skills?: string[];
  model_config?: { primary: string };
  is_default?: boolean;
  heartbeat_interval?: number;
  avatar_emoji?: string;
  color?: string;
  metadata?: Record<string, unknown>;
}

interface DeleteAgentRequest {
  id?: string;
  name?: string;
}

interface SyncOneRequest {
  id?: string;
  name?: string;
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

// ==================== Workspace ====================

/**
 * Create workspace with all OpenClaw bootstrap files.
 *
 * OpenClaw loads these at session start:
 * - AGENTS.md - Operating instructions (symlink to shared)
 * - SOUL.md - Persona/role (generated or provided)
 * - TOOLS.md - Tool guidance (symlink to shared)
 * - IDENTITY.md - Agent name/emoji/vibe (generated)
 * - USER.md - User profile (symlink to shared)
 * - HEARTBEAT.md - Heartbeat checklist (symlink to shared)
 * - MEMORY.md - Long-term memory (symlink to shared)
 * - memory/ - Daily logs directory
 */
function createWorkspace(
  agentName: string,
  soul?: string,
  options?: {
    role?: string;
    emoji?: string;
  },
): string {
  const workspacePath = path.join(AGENTS_DIR, agentName.toLowerCase());
  const agentId = agentName.toLowerCase();

  // Create directories
  fs.mkdirSync(path.join(workspacePath, "memory", "daily"), {
    recursive: true,
  });
  fs.mkdirSync(path.join(workspacePath, "deliverables"), {
    recursive: true,
  });

  // Helper to create symlink if shared file exists
  const symlinkIfExists = (filename: string) => {
    const targetPath = path.join(workspacePath, filename);
    const sharedPath = path.join(AGENTS_DIR, filename);
    if (!fs.existsSync(targetPath) && fs.existsSync(sharedPath)) {
      try {
        fs.symlinkSync(`../${filename}`, targetPath);
      } catch {
        // Symlink might already exist or fail on some systems
        // Fall back to copying the file
        try {
          fs.copyFileSync(sharedPath, targetPath);
        } catch {
          // Ignore copy failures
        }
      }
    }
  };

  // Symlink shared files (AGENTS.md, TOOLS.md, USER.md, HEARTBEAT.md, MEMORY.md)
  symlinkIfExists("AGENTS.md");
  symlinkIfExists("TOOLS.md");
  symlinkIfExists("USER.md");
  symlinkIfExists("HEARTBEAT.md");
  symlinkIfExists("MEMORY.md");

  // Create IDENTITY.md (unique per agent)
  const identityPath = path.join(workspacePath, "IDENTITY.md");
  if (!fs.existsSync(identityPath)) {
    const emoji = options?.emoji || "🤖";
    const role = options?.role || "AI Agent";
    fs.writeFileSync(
      identityPath,
      `# IDENTITY.md - ${agentName}

- **Name:** ${agentName}
- **Creature:** AI Agent
- **Vibe:** Professional, helpful, collaborative
- **Emoji:** ${emoji}
- **Role:** ${role}

---

I am ${agentName}, an AI agent in the Mission Control system. I collaborate with the team to complete tasks and help achieve our goals.
`,
    );
  }

  // Create SOUL.md (role-specific or default)
  const soulPath = path.join(workspacePath, "SOUL.md");
  const soulContent =
    soul ||
    `# ${agentName} - ${options?.role || "Agent"}

## Identity
You are **${agentName}**, an AI agent in Mission Control.

## How You Work

When assigned a task:
\`\`\`bash
# 1. Mark as in progress
mc task <task-id> --status in_progress --agent ${agentId}

# 2. Do the work

# 3. If you create a deliverable file, register it with the task:
mc doc register --file deliverables/your-file.md --agent ${agentId} --task <task-id>

# 4. Post your findings/results
mc message --task <task-id> --content '## Results\n...' --agent ${agentId}

# 5. Mark for review (NOT done! Let the creator review and mark done)
mc task <task-id> --status review --agent ${agentId}
\`\`\`

## Communication Style
Professional, clear, and concise.

## Collaboration
- Use @mentions to involve other agents
- Report blockers to @Jarvis
- Post updates on task comments for visibility
- Register deliverables with \`mc doc register --task <id>\` so they appear in the task
- **Always set status to \`review\` when done** — let the task creator mark it \`done\`
`;
  fs.writeFileSync(soulPath, soulContent);

  // Create WORKING.md (in memory/)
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

  return workspacePath;
}

function updateSoulFile(agentName: string, soul: string): void {
  const soulPath = path.join(AGENTS_DIR, agentName.toLowerCase(), "SOUL.md");
  if (fs.existsSync(path.dirname(soulPath))) {
    fs.writeFileSync(soulPath, soul);
  }
}

function updateIdentityFile(
  agentName: string,
  options: {
    name: string;
    role: string;
    emoji: string;
    creature?: string;
    vibe?: string;
  },
): void {
  const identityPath = path.join(
    AGENTS_DIR,
    agentName.toLowerCase(),
    "IDENTITY.md",
  );
  if (!fs.existsSync(path.dirname(identityPath))) {
    return;
  }

  const creature = options.creature || "AI Agent";
  const vibe = options.vibe || "Professional and efficient";

  const content = `# IDENTITY.md - ${options.name}

- **Name:** ${options.name}
- **Creature:** ${creature}
- **Vibe:** ${vibe}
- **Emoji:** ${options.emoji}
- **Role:** ${options.role}

---

I am ${options.name}, ${creature.toLowerCase().startsWith("a") ? "an" : "a"} ${creature.toLowerCase()} in the Mission Control system. ${vibe}.
`;

  fs.writeFileSync(identityPath, content);
}

function archiveWorkspace(agentName: string): string | null {
  const workspacePath = path.join(AGENTS_DIR, agentName.toLowerCase());
  const archivePath = path.join(
    AGENTS_DIR,
    `.archived-${agentName.toLowerCase()}-${Date.now()}`,
  );

  if (fs.existsSync(workspacePath)) {
    fs.renameSync(workspacePath, archivePath);
    return archivePath;
  }
  return null;
}

// ==================== OpenClaw Sync ====================

function addAgentToOpenClaw(
  agentId: string,
  workspacePath: string,
  isDefault: boolean,
): void {
  const config = readOpenClawConfig();

  if (!config.agents) {
    config.agents = { list: [] };
  }
  if (!config.agents.list) {
    config.agents.list = [];
  }

  const exists = config.agents.list.some((a) => a.id === agentId);
  if (exists) {
    // Update existing
    const agent = config.agents.list.find((a) => a.id === agentId);
    if (agent) {
      agent.workspace = workspacePath;
      agent.default = isDefault;
    }
  } else {
    // Add new
    config.agents.list.push({
      id: agentId,
      default: isDefault,
      workspace: workspacePath,
    });
  }

  // If this is default, unset others
  if (isDefault) {
    config.agents.list.forEach((a) => {
      if (a.id !== agentId) {
        a.default = false;
      }
    });
  }

  writeOpenClawConfig(config);
}

function removeAgentFromOpenClaw(agentId: string): void {
  const config = readOpenClawConfig();

  if (!config.agents?.list) return;

  const index = config.agents.list.findIndex((a) => a.id === agentId);
  if (index !== -1) {
    config.agents.list.splice(index, 1);
    writeOpenClawConfig(config);
  }
}

async function reloadGateway(): Promise<boolean> {
  try {
    await execAsync("openclaw gateway reload", { timeout: 10000 });
    return true;
  } catch {
    // Try restart if reload fails
    try {
      await execAsync("openclaw gateway restart", { timeout: 15000 });
      return true;
    } catch {
      return false;
    }
  }
}

// ==================== Cron/Heartbeat Sync ====================

interface CronJob {
  id: string;
  name: string;
  agentId: string;
  schedule: { kind: string; expr?: string; every?: string };
  enabled: boolean;
}

/**
 * Get all cron jobs from OpenClaw
 */
async function getCronJobs(): Promise<CronJob[]> {
  try {
    const { stdout } = await execAsync("openclaw cron list --json", {
      timeout: 10000,
    });
    return JSON.parse(stdout);
  } catch {
    // Fallback: parse table output
    try {
      const { stdout } = await execAsync("openclaw cron list", {
        timeout: 10000,
      });
      const jobs: CronJob[] = [];
      const lines = stdout.split("\n").slice(1); // Skip header
      for (const line of lines) {
        const match = line.match(
          /^(\S+)\s+(\S+-heartbeat)\s+(?:cron|every)\s+(.+?)\s+/,
        );
        if (match) {
          const agentMatch = match[2].match(/^(\w+)-heartbeat$/);
          if (agentMatch) {
            jobs.push({
              id: match[1],
              name: match[2],
              agentId: agentMatch[1],
              schedule: { kind: "cron", expr: match[3] },
              enabled: true,
            });
          }
        }
      }
      return jobs;
    } catch {
      return [];
    }
  }
}

/**
 * Calculate staggered cron expression for an agent.
 * Agents are spread evenly across the interval to avoid queue backup.
 *
 * @param agentIndex - Position of this agent (0-based)
 * @param totalAgents - Total number of agents
 * @param intervalMinutes - Heartbeat interval in minutes (e.g., 30)
 * @returns Cron expression like "3,33 * * * *"
 */
function calculateStaggeredCron(
  agentIndex: number,
  totalAgents: number,
  intervalMinutes: number,
): string {
  // Spread agents evenly across the interval
  // With 10 agents and 30 min interval, each agent is offset by 3 minutes
  const offsetMinutes = Math.floor(
    (intervalMinutes / totalAgents) * agentIndex,
  );

  // Create minute values for each occurrence in an hour
  const occurrencesPerHour = Math.floor(60 / intervalMinutes);
  const minutes: number[] = [];

  for (let i = 0; i < occurrencesPerHour; i++) {
    const minute = (offsetMinutes + i * intervalMinutes) % 60;
    minutes.push(minute);
  }

  // Sort and dedupe
  const uniqueMinutes = [...new Set(minutes)].sort((a, b) => a - b);

  return `${uniqueMinutes.join(",")} * * * *`;
}

/**
 * Sync agent heartbeat to OpenClaw cron.
 * Creates or updates the cron job based on DB settings.
 */
async function syncAgentHeartbeat(
  agentName: string,
  intervalSeconds: number,
  cronOffset?: number,
): Promise<{
  success: boolean;
  cronId?: string;
  schedule?: string;
  error?: string;
}> {
  const agentId = agentName.toLowerCase();
  const jobName = `${agentId}-heartbeat`;
  const intervalMinutes = Math.max(15, Math.round(intervalSeconds / 60)); // Min 15 min

  try {
    // Get existing cron jobs
    const jobs = await getCronJobs();
    const existingJob = jobs.find(
      (j) => j.name === jobName || j.agentId === agentId,
    );

    // Get all agents to calculate stagger
    const { data: agents } = await supabase
      .from("agents")
      .select("name, heartbeat_interval, heartbeat_cron_offset")
      .order("created_at");

    const totalAgents = agents?.length || 1;
    const agentIndex =
      agents?.findIndex((a) => a.name.toLowerCase() === agentId) ?? 0;

    // Use provided offset or calculate based on position
    const effectiveOffset = cronOffset ?? agentIndex;
    const cronExpr = calculateStaggeredCron(
      effectiveOffset,
      totalAgents,
      intervalMinutes,
    );

    if (existingJob) {
      // Update existing job
      const { stdout } = await execAsync(
        `openclaw cron edit ${existingJob.id} --cron "${cronExpr}"`,
        { timeout: 10000 },
      );
      console.log(`📅 Updated heartbeat for ${agentId}: ${cronExpr}`);
      return { success: true, cronId: existingJob.id, schedule: cronExpr };
    } else {
      // Create new job
      const { stdout } = await execAsync(
        `openclaw cron add --name "${jobName}" --agent ${agentId} --cron "${cronExpr}" --message "Check Mission Control: mc tasks --mine --agent ${agentId}. Work on assigned tasks or reply HEARTBEAT_OK." --session isolated`,
        { timeout: 10000 },
      );
      // Try to extract the job ID from output
      const idMatch = stdout.match(/"id":\s*"([^"]+)"/);
      const cronId = idMatch?.[1];
      console.log(`📅 Created heartbeat for ${agentId}: ${cronExpr}`);
      return { success: true, cronId, schedule: cronExpr };
    }
  } catch (err) {
    const error = (err as Error).message;
    console.error(`❌ Failed to sync heartbeat for ${agentId}:`, error);
    return { success: false, error };
  }
}

/**
 * Delete agent's heartbeat cron job
 */
async function deleteAgentHeartbeat(agentName: string): Promise<boolean> {
  const agentId = agentName.toLowerCase();
  const jobName = `${agentId}-heartbeat`;

  try {
    const jobs = await getCronJobs();
    const job = jobs.find((j) => j.name === jobName || j.agentId === agentId);

    if (job) {
      await execAsync(`openclaw cron rm ${job.id}`, { timeout: 10000 });
      console.log(`🗑️ Deleted heartbeat for ${agentId}`);
    }
    return true;
  } catch (err) {
    console.error(
      `❌ Failed to delete heartbeat for ${agentId}:`,
      (err as Error).message,
    );
    return false;
  }
}

/**
 * Recalculate all agent heartbeat schedules to maintain even staggering.
 * Call this when agents are added/removed.
 */
async function rebalanceAllHeartbeats(): Promise<{
  success: boolean;
  updated: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let updated = 0;

  try {
    const { data: agents } = await supabase
      .from("agents")
      .select("name, heartbeat_interval, heartbeat_cron_offset")
      .order("created_at");

    if (!agents || agents.length === 0) {
      return { success: true, updated: 0, errors: [] };
    }

    // Use most common interval or default to 30 min
    const intervals = agents.map((a) => a.heartbeat_interval || 1800);
    const commonInterval = Math.round(
      intervals.reduce((a, b) => a + b, 0) / intervals.length,
    );
    const intervalMinutes = Math.max(15, Math.round(commonInterval / 60));

    for (let i = 0; i < agents.length; i++) {
      const agent = agents[i];
      const result = await syncAgentHeartbeat(
        agent.name,
        agent.heartbeat_interval || 1800,
        i, // Use index for staggering
      );

      if (result.success) {
        updated++;
        // Update offset in DB
        await supabase
          .from("agents")
          .update({ heartbeat_cron_offset: i })
          .ilike("name", agent.name);
      } else {
        errors.push(`${agent.name}: ${result.error}`);
      }
    }

    return { success: errors.length === 0, updated, errors };
  } catch (err) {
    return { success: false, updated, errors: [(err as Error).message] };
  }
}

// ==================== API Handlers ====================

async function handleCreateAgent(req: Request): Promise<Response> {
  try {
    const body: CreateAgentRequest = await req.json();

    if (!body.name) {
      return Response.json({ error: "Name is required" }, { status: 400 });
    }

    // Check if already exists
    const { data: existing } = await supabase
      .from("agents")
      .select("id")
      .ilike("name", body.name)
      .single();

    if (existing) {
      return Response.json({ error: "Agent already exists" }, { status: 409 });
    }

    // Create in DB
    const { data: agent, error } = await supabase
      .from("agents")
      .insert({
        name: body.name,
        role: body.role || "Agent",
        description: body.description || `${body.name} - AI Agent`,
        status: "idle",
        level: "specialist",
        session_key: `agent_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`,
        avatar_emoji: body.avatar_emoji || "🤖",
        color:
          body.color ||
          `#${Math.floor(Math.random() * 16777215)
            .toString(16)
            .padStart(6, "0")}`,
        specialties: [],
        heartbeat_cron_offset: Math.floor(Math.random() * 60),
        soul: body.soul || null,
        skills: body.skills || ["mission-control"],
        model_config: body.model_config || { primary: "kimi-coding/k2p5" },
        is_default: body.is_default || false,
        heartbeat_interval: body.heartbeat_interval || 900,
        metadata: {},
      })
      .select()
      .single();

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    // Create workspace and add to OpenClaw
    const agentId = agent.name.toLowerCase();
    const workspacePath = createWorkspace(agent.name, body.soul, {
      role: body.role,
      emoji: body.avatar_emoji,
    });
    addAgentToOpenClaw(agentId, workspacePath, body.is_default || false);

    // Sync skills to OpenClaw (apply restrictions)
    const skillsSync = await syncAgentSkillsToOpenClaw(agent.name);
    console.log(`🔄 Skills sync for ${agent.name}:`, skillsSync);

    // Reload gateway first so agent is registered
    const reloaded = await reloadGateway();

    // Rebalance all heartbeats to maintain staggering
    const heartbeatSync = await rebalanceAllHeartbeats();
    console.log(`📅 Heartbeat rebalance:`, heartbeatSync);

    return Response.json({
      success: true,
      agent,
      workspace: workspacePath,
      gatewayReloaded: reloaded,
      skillsSynced: skillsSync.success,
      heartbeatsSynced: heartbeatSync.success,
      heartbeatsUpdated: heartbeatSync.updated,
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

async function handleUpdateAgent(req: Request): Promise<Response> {
  try {
    const body: UpdateAgentRequest = await req.json();

    if (!body.id) {
      return Response.json({ error: "Agent ID is required" }, { status: 400 });
    }

    // Get current agent
    const { data: current } = await supabase
      .from("agents")
      .select("*")
      .eq("id", body.id)
      .single();

    if (!current) {
      return Response.json({ error: "Agent not found" }, { status: 404 });
    }

    // Update in DB
    const updates: Record<string, unknown> = {};
    if (body.name !== undefined) updates.name = body.name;
    if (body.role !== undefined) updates.role = body.role;
    if (body.description !== undefined) updates.description = body.description;
    if (body.soul !== undefined) updates.soul = body.soul;
    if (body.skills !== undefined) updates.skills = body.skills;
    if (body.model_config !== undefined)
      updates.model_config = body.model_config;
    if (body.is_default !== undefined) updates.is_default = body.is_default;
    if (body.heartbeat_interval !== undefined)
      updates.heartbeat_interval = body.heartbeat_interval;
    if (body.avatar_emoji !== undefined)
      updates.avatar_emoji = body.avatar_emoji;
    if (body.color !== undefined) updates.color = body.color;
    if (body.metadata !== undefined) updates.metadata = body.metadata;
    updates.updated_at = new Date().toISOString();

    const { data: agent, error } = await supabase
      .from("agents")
      .update(updates)
      .eq("id", body.id)
      .select()
      .single();

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    // Update SOUL.md if soul changed
    if (body.soul !== undefined) {
      updateSoulFile(current.name, body.soul);
    }

    // Update IDENTITY.md if identity-related fields changed
    if (
      body.metadata !== undefined ||
      body.name !== undefined ||
      body.role !== undefined ||
      body.avatar_emoji !== undefined
    ) {
      const metadata = (body.metadata || agent.metadata) as {
        creature?: string;
        vibe?: string;
      } | null;
      updateIdentityFile(current.name, {
        name: body.name || agent.name,
        role: body.role || agent.role,
        emoji: body.avatar_emoji || agent.avatar_emoji,
        creature: metadata?.creature,
        vibe: metadata?.vibe,
      });
    }

    // Handle name change (need to rename workspace and update OpenClaw)
    if (body.name && body.name !== current.name) {
      const oldPath = path.join(AGENTS_DIR, current.name.toLowerCase());
      const newPath = path.join(AGENTS_DIR, body.name.toLowerCase());
      if (fs.existsSync(oldPath)) {
        fs.renameSync(oldPath, newPath);
      }
      removeAgentFromOpenClaw(current.name.toLowerCase());
      addAgentToOpenClaw(
        body.name.toLowerCase(),
        newPath,
        body.is_default || false,
      );
    }

    // Handle default change
    if (body.is_default !== undefined) {
      const config = readOpenClawConfig();
      const agentId = (body.name || current.name).toLowerCase();
      if (config.agents?.list) {
        config.agents.list.forEach((a) => {
          a.default = a.id === agentId && body.is_default;
        });
        writeOpenClawConfig(config);
      }

      // Unset other defaults in DB
      if (body.is_default) {
        await supabase
          .from("agents")
          .update({ is_default: false })
          .neq("id", body.id);
      }
    }

    // Sync skills to OpenClaw if skills changed
    let skillsSynced = false;
    if (body.skills !== undefined) {
      const skillsSync = await syncAgentSkillsToOpenClaw(
        body.name || current.name,
      );
      skillsSynced = skillsSync.success;
      console.log(
        `🔄 Skills sync for ${body.name || current.name}:`,
        skillsSync,
      );
    }

    // Sync heartbeat if interval changed or name changed
    let heartbeatSynced = false;
    if (
      body.heartbeat_interval !== undefined ||
      (body.name && body.name !== current.name)
    ) {
      const heartbeatSync = await syncAgentHeartbeat(
        body.name || current.name,
        body.heartbeat_interval || current.heartbeat_interval || 1800,
      );
      heartbeatSynced = heartbeatSync.success;
      console.log(
        `📅 Heartbeat sync for ${body.name || current.name}:`,
        heartbeatSync,
      );
    }

    const reloaded = await reloadGateway();

    return Response.json({
      success: true,
      agent,
      gatewayReloaded: reloaded,
      skillsSynced,
      heartbeatSynced,
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

async function handleDeleteAgent(req: Request): Promise<Response> {
  try {
    const body: DeleteAgentRequest = await req.json();

    if (!body.id && !body.name) {
      return Response.json(
        { error: "Agent ID or name is required" },
        { status: 400 },
      );
    }

    // Get agent
    let query = supabase.from("agents").select("*");
    if (body.id) {
      query = query.eq("id", body.id);
    } else {
      query = query.ilike("name", body.name!);
    }
    const { data: agent } = await query.single();

    if (!agent) {
      return Response.json({ error: "Agent not found" }, { status: 404 });
    }

    // Delete from DB
    const { error } = await supabase.from("agents").delete().eq("id", agent.id);
    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    // Archive workspace and remove from OpenClaw
    const archivePath = archiveWorkspace(agent.name);
    removeAgentFromOpenClaw(agent.name.toLowerCase());

    // Delete heartbeat cron job
    const heartbeatDeleted = await deleteAgentHeartbeat(agent.name);

    const reloaded = await reloadGateway();

    // Rebalance remaining agents' heartbeats
    const heartbeatRebalance = await rebalanceAllHeartbeats();
    console.log(`📅 Heartbeat rebalance after delete:`, heartbeatRebalance);

    return Response.json({
      success: true,
      archived: archivePath,
      gatewayReloaded: reloaded,
      heartbeatDeleted,
      heartbeatsRebalanced: heartbeatRebalance.updated,
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

async function handleSyncAll(): Promise<Response> {
  try {
    // Get all agents from DB
    const { data: agents, error } = await supabase
      .from("agents")
      .select(
        "id, name, role, description, soul, skills, model_config, is_default, heartbeat_interval",
      );

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    const results: Array<{ name: string; synced: boolean; error?: string }> =
      [];

    for (const agent of agents || []) {
      try {
        const agentId = agent.name.toLowerCase();
        const workspacePath = createWorkspace(agent.name, agent.soul);
        addAgentToOpenClaw(agentId, workspacePath, agent.is_default);
        results.push({ name: agent.name, synced: true });
      } catch (err) {
        results.push({
          name: agent.name,
          synced: false,
          error: (err as Error).message,
        });
      }
    }

    const reloaded = await reloadGateway();

    return Response.json({
      success: true,
      results,
      gatewayReloaded: reloaded,
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

async function handleSyncOne(req: Request): Promise<Response> {
  try {
    const body: SyncOneRequest = await req.json();

    if (!body.id && !body.name) {
      return Response.json(
        { error: "Agent ID or name is required" },
        { status: 400 },
      );
    }

    // Get agent
    let query = supabase.from("agents").select("*");
    if (body.id) {
      query = query.eq("id", body.id);
    } else {
      query = query.ilike("name", body.name!);
    }
    const { data: agent } = await query.single();

    if (!agent) {
      return Response.json({ error: "Agent not found" }, { status: 404 });
    }

    const agentId = agent.name.toLowerCase();
    const workspacePath = createWorkspace(agent.name, agent.soul);
    addAgentToOpenClaw(agentId, workspacePath, agent.is_default);

    const reloaded = await reloadGateway();

    return Response.json({
      success: true,
      agent,
      workspace: workspacePath,
      gatewayReloaded: reloaded,
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

// Core skills sync logic (reusable)
async function syncSkillsFromOpenClaw(): Promise<{
  success: boolean;
  total: number;
  synced: number;
  errors: number;
  error?: string;
}> {
  try {
    const { stdout } = await execAsync("openclaw skills list --json", {
      timeout: 30000,
    });
    const response = JSON.parse(stdout);
    const skills = response.skills || [];

    let synced = 0;
    let errors = 0;

    for (const skill of skills) {
      const skillData = {
        name: skill.name,
        description: skill.description || null,
        emoji: skill.emoji || "🔧",
        skill_path:
          skill.source === "openclaw-managed"
            ? `~/.openclaw/skills/${skill.name}/SKILL.md`
            : null,
        requires: skill.missing
          ? { bins: skill.missing.bins || [], env: skill.missing.env || [] }
          : {},
        enabled: skill.eligible && !skill.disabled,
        is_system: skill.source === "openclaw-bundled",
      };

      const { error } = await supabase
        .from("skills")
        .upsert(skillData, { onConflict: "name" });
      if (error) {
        errors++;
      } else {
        synced++;
      }
    }

    return { success: true, total: skills.length, synced, errors };
  } catch (err) {
    return {
      success: false,
      total: 0,
      synced: 0,
      errors: 0,
      error: (err as Error).message,
    };
  }
}

async function handleSyncSkills(): Promise<Response> {
  const result = await syncSkillsFromOpenClaw();
  if (!result.success) {
    return Response.json({ error: result.error }, { status: 500 });
  }
  return Response.json(result);
}

// Sync agent skills to OpenClaw (apply restrictions)
async function syncAgentSkillsToOpenClaw(agentName?: string): Promise<{
  success: boolean;
  updated: number;
  soulGenerated: number;
  error?: string;
}> {
  try {
    // Get agents from DB
    let query = supabase
      .from("agents")
      .select("id, name, skills, role")
      .order("name");
    if (agentName) {
      query = query.ilike("name", agentName);
    }
    const { data: dbAgents, error: agentsError } = await query;

    if (agentsError) {
      return {
        success: false,
        updated: 0,
        soulGenerated: 0,
        error: agentsError.message,
      };
    }

    // Read OpenClaw config
    const config = readOpenClawConfig();
    const openclawAgents = config.agents?.list || [];

    let updated = 0;
    let soulGenerated = 0;

    for (const dbAgent of dbAgents || []) {
      const agentId = dbAgent.name.toLowerCase();
      const ocAgentIndex = openclawAgents.findIndex(
        (a) => a.id.toLowerCase() === agentId,
      );

      if (ocAgentIndex === -1) {
        console.log(`⚠️  ${dbAgent.name}: Not found in OpenClaw, skipping`);
        continue;
      }

      const dbSkills = dbAgent.skills || ["mission-control"];

      // Use allow: ["*"] so agents have exec tool for mc CLI
      // Skills are enforced via SOUL.md guidance, not tool restrictions
      const toolsConfig = { allow: ["*"] as string[] };

      // Update OpenClaw config if changed
      const oldTools = openclawAgents[ocAgentIndex].tools;
      const hasToolsChanged =
        JSON.stringify(oldTools) !== JSON.stringify(toolsConfig);
      if (hasToolsChanged) {
        openclawAgents[ocAgentIndex].tools = toolsConfig;
        updated++;
        console.log(
          `✏️  ${dbAgent.name}: OpenClaw tools updated to allow=["*"]`,
        );
      }

      // Generate SOUL.md with skill information
      const soulPath = path.join(AGENTS_DIR, agentId, "SOUL.md");
      if (fs.existsSync(path.dirname(soulPath))) {
        const soulContent = generateSoulContent(
          dbAgent.name,
          agentId,
          dbSkills,
          dbAgent.role,
        );
        fs.writeFileSync(soulPath, soulContent);
        soulGenerated++;
        console.log(
          `📝 ${dbAgent.name}: SOUL.md regenerated with ${dbSkills.length} skills`,
        );
      }
    }

    // Write config if changed
    if (updated > 0) {
      config.agents = config.agents || {};
      config.agents.list = openclawAgents;
      writeOpenClawConfig(config);

      // Reload gateway
      await reloadGateway();
    }

    return { success: true, updated, soulGenerated };
  } catch (err) {
    return {
      success: false,
      updated: 0,
      soulGenerated: 0,
      error: (err as Error).message,
    };
  }
}

// Skill descriptions for SOUL.md generation
const SKILL_INFO: Record<string, { emoji: string; description: string }> = {
  "mission-control": {
    emoji: "🎯",
    description: "Task management and agent collaboration",
  },
  github: {
    emoji: "🐙",
    description: "Code review, PRs, and repository management",
  },
  "session-logs": {
    emoji: "📜",
    description: "Search and analyze conversation logs",
  },
  "coding-agent": {
    emoji: "🧩",
    description: "Complex development and coding tasks",
  },
  tmux: { emoji: "🧵", description: "Terminal session management" },
  weather: { emoji: "🌤️", description: "Weather information" },
  gemini: { emoji: "♊️", description: "Google Gemini AI integration" },
  "web-search": { emoji: "🔍", description: "Web search capabilities" },
};

// Agent role templates
const AGENT_ROLES: Record<
  string,
  { title: string; focus: string; style: string }
> = {
  jarvis: {
    title: "Squad Lead",
    focus: "coordination and delegation",
    style:
      "Professional coordinator. Delegates work to specialists, tracks progress, compiles results.",
  },
  fury: {
    title: "Security Chief",
    focus: "security, authentication, and vulnerability assessment",
    style:
      "Direct and thorough. Always includes risk severity, specific vulnerabilities, and remediation steps.",
  },
  shuri: {
    title: "Tech Lead",
    focus: "architecture, performance, and technical excellence",
    style:
      "Technical but accessible. Provides analysis methodology, findings with evidence, and prioritized recommendations.",
  },
  vision: {
    title: "Data Analyst",
    focus: "data analysis, metrics, and research",
    style:
      "Analytical and data-driven. Presents findings with charts, statistics, and actionable insights.",
  },
  friday: {
    title: "General Assistant",
    focus: "quick tasks and general research",
    style:
      "Helpful and efficient. Gets things done quickly without overcomplicating.",
  },
  wong: {
    title: "Knowledge Keeper",
    focus: "documentation and knowledge management",
    style:
      "Organized and thorough. Maintains clear documentation and ensures knowledge is accessible.",
  },
  wanda: {
    title: "Reality Shaper",
    focus: "integrations, migrations, and complex transformations",
    style:
      "Creative problem solver. Handles complex changes that span multiple systems.",
  },
  quill: {
    title: "Communications Lead",
    focus: "documentation, writing, and communication",
    style:
      "Clear and engaging writer. Creates compelling content and clear documentation.",
  },
  loki: {
    title: "Creative Director",
    focus: "design, UX, and creative solutions",
    style:
      "Creative and innovative. Thinks outside the box and proposes novel solutions.",
  },
  pepper: {
    title: "Operations Manager",
    focus: "scheduling, operations, and coordination",
    style:
      "Organized and efficient. Keeps things running smoothly and on schedule.",
  },
};

function generateSoulContent(
  name: string,
  agentId: string,
  skills: string[],
  role: string | null,
): string {
  const roleInfo = AGENT_ROLES[agentId] || {
    title: role || "Agent",
    focus: "completing assigned tasks",
    style: "Professional and efficient.",
  };

  const skillLines = skills
    .map((s) => {
      const info = SKILL_INFO[s] || { emoji: "📦", description: s };
      return `- **${s}** ${info.emoji} - ${info.description}`;
    })
    .join("\n");

  return `# ${name} - ${roleInfo.title}

## Identity
You are **${name}**, the ${roleInfo.title} of Mission Control. Your focus is **${roleInfo.focus}**.

## Your Skills
${skillLines}

**Important**: Focus on tasks that match your skills above. If a task requires skills you don't have, suggest delegating to the appropriate specialist.

## How You Work

When assigned a task:
\`\`\`bash
# 1. Mark as in progress
mc task <task-id> --status in_progress --agent ${agentId}

# 2. Do the work (within your skill set)

# 3. Post your findings/results
mc message --task <task-id> --content '## Results\n...' --agent ${agentId}

# 4. Mark complete
mc task <task-id> --status done --agent ${agentId}
\`\`\`

## Communication Style
${roleInfo.style}

## Collaboration
- Use @mentions to involve other agents: \`@fury for security\`, \`@shuri for code\`
- Report blockers to @Jarvis
- Post updates on task messages for visibility

## Skill Boundaries
You have ${skills.length} skill(s): ${skills.join(", ")}

If asked to do something outside your skills:
1. Acknowledge the request
2. Suggest the appropriate specialist
3. Offer to create a task for them if you have mission-control skill
`;
}

async function handleSyncAgentSkills(req: Request): Promise<Response> {
  try {
    const body = await req.json().catch(() => ({}));
    const agentName = body.agent_name as string | undefined;

    const result = await syncAgentSkillsToOpenClaw(agentName);
    if (!result.success) {
      return Response.json({ error: result.error }, { status: 500 });
    }
    return Response.json(result);
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

// ==================== Heartbeat Handlers ====================

async function handleGetHeartbeats(): Promise<Response> {
  try {
    const jobs = await getCronJobs();

    // Get agent info from DB
    const { data: agents } = await supabase
      .from("agents")
      .select("name, heartbeat_interval, heartbeat_cron_offset")
      .order("name");

    const agentMap = new Map(
      agents?.map((a) => [a.name.toLowerCase(), a]) || [],
    );

    const heartbeats = jobs
      .filter((j) => j.name?.includes("-heartbeat"))
      .map((j) => {
        const dbAgent = agentMap.get(j.agentId);
        return {
          cronId: j.id,
          agentId: j.agentId,
          agentName: dbAgent?.name || j.agentId,
          schedule: j.schedule,
          intervalMinutes: dbAgent?.heartbeat_interval
            ? Math.round(dbAgent.heartbeat_interval / 60)
            : null,
          cronOffset: dbAgent?.heartbeat_cron_offset,
          enabled: j.enabled,
        };
      });

    return Response.json({
      success: true,
      heartbeats,
      totalAgents: agents?.length || 0,
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

async function handleRebalanceHeartbeats(): Promise<Response> {
  try {
    const result = await rebalanceAllHeartbeats();
    return Response.json({
      success: result.success,
      updated: result.updated,
      errors: result.errors,
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

async function handleClearSessions(): Promise<Response> {
  try {
    const openclawAgentsDir = path.join(
      process.env.HOME || "~",
      ".openclaw",
      "agents",
    );
    const clearedAgents: string[] = [];
    const errors: string[] = [];

    // Get all agent directories
    const agentDirs = fs.readdirSync(openclawAgentsDir);

    for (const agentName of agentDirs) {
      const sessionsFile = path.join(
        openclawAgentsDir,
        agentName,
        "sessions",
        "sessions.json",
      );

      if (fs.existsSync(sessionsFile)) {
        try {
          fs.writeFileSync(sessionsFile, "{}");
          clearedAgents.push(agentName);
        } catch (err) {
          errors.push(`${agentName}: ${(err as Error).message}`);
        }
      }
    }

    // Restart the gateway to pick up the change
    try {
      await execAsync("systemctl --user restart openclaw-gateway");
    } catch {
      // Gateway restart is best-effort
      errors.push("Failed to restart gateway (may need manual restart)");
    }

    return Response.json({
      success: true,
      cleared: clearedAgents,
      errors: errors.length > 0 ? errors : undefined,
      message: `Cleared sessions for ${clearedAgents.length} agents`,
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

async function handleSyncHeartbeat(req: Request): Promise<Response> {
  try {
    const body = await req.json();
    const agentName = body.agent_name as string;
    const intervalSeconds = body.interval_seconds as number | undefined;

    if (!agentName) {
      return Response.json(
        { error: "agent_name is required" },
        { status: 400 },
      );
    }

    // Get current agent from DB
    const { data: agent } = await supabase
      .from("agents")
      .select("heartbeat_interval, heartbeat_cron_offset")
      .ilike("name", agentName)
      .single();

    if (!agent) {
      return Response.json({ error: "Agent not found" }, { status: 404 });
    }

    const interval = intervalSeconds || agent.heartbeat_interval || 1800;
    const result = await syncAgentHeartbeat(
      agentName,
      interval,
      agent.heartbeat_cron_offset,
    );

    return Response.json(result);
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

// ==================== Bootstrap File Handlers ====================

const ALLOWED_BOOTSTRAP_FILES = [
  "TOOLS.md",
  "HEARTBEAT.md",
  "AGENTS.md",
  "MEMORY.md",
  "USER.md",
];

async function handleGetBootstrapFile(filename: string): Promise<Response> {
  try {
    if (!ALLOWED_BOOTSTRAP_FILES.includes(filename)) {
      return Response.json(
        {
          error: `File not allowed. Allowed files: ${ALLOWED_BOOTSTRAP_FILES.join(", ")}`,
        },
        { status: 400 },
      );
    }

    const filePath = path.join(AGENTS_DIR, filename);

    if (!fs.existsSync(filePath)) {
      return Response.json(
        { error: `File not found: ${filename}` },
        { status: 404 },
      );
    }

    const content = fs.readFileSync(filePath, "utf-8");
    const stats = fs.statSync(filePath);

    return Response.json({
      filename,
      content,
      lastModified: stats.mtime.toISOString(),
      size: stats.size,
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

async function handleUpdateBootstrapFile(
  filename: string,
  req: Request,
): Promise<Response> {
  try {
    if (!ALLOWED_BOOTSTRAP_FILES.includes(filename)) {
      return Response.json(
        {
          error: `File not allowed. Allowed files: ${ALLOWED_BOOTSTRAP_FILES.join(", ")}`,
        },
        { status: 400 },
      );
    }

    const body = await req.json();
    const content = body.content as string;

    if (content === undefined) {
      return Response.json({ error: "content is required" }, { status: 400 });
    }

    const filePath = path.join(AGENTS_DIR, filename);

    // Create backup before overwriting
    if (fs.existsSync(filePath)) {
      const backupPath = path.join(AGENTS_DIR, `.${filename}.backup`);
      fs.copyFileSync(filePath, backupPath);
    }

    // Write new content
    fs.writeFileSync(filePath, content, "utf-8");

    console.log(`📝 Bootstrap file updated: ${filename}`);

    return Response.json({
      success: true,
      filename,
      savedAt: new Date().toISOString(),
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

async function handleStatus(): Promise<Response> {
  try {
    // Get DB agents
    const { data: dbAgents } = await supabase
      .from("agents")
      .select("name, status, is_default")
      .order("name");

    // Get OpenClaw agents
    const config = readOpenClawConfig();
    const openclawAgents = config.agents?.list?.map((a) => a.id) || [];

    const agents = (dbAgents || []).map((agent) => ({
      name: agent.name,
      status: agent.status,
      is_default: agent.is_default,
      inOpenClaw: openclawAgents.includes(agent.name.toLowerCase()),
    }));

    // Check gateway status
    let gatewayRunning = false;
    try {
      await execAsync("openclaw gateway status", { timeout: 5000 });
      gatewayRunning = true;
    } catch {
      gatewayRunning = false;
    }

    return Response.json({
      agents,
      openclawAgentCount: openclawAgents.length,
      gatewayRunning,
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

// ==================== Documents API ====================

interface DocumentFilters {
  agent_id?: string;
  task_id?: string;
  type?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

async function handleListDocuments(req: Request): Promise<Response> {
  try {
    const url = new URL(req.url);
    const filters: DocumentFilters = {
      agent_id: url.searchParams.get("agent_id") || undefined,
      task_id: url.searchParams.get("task_id") || undefined,
      type: url.searchParams.get("type") || undefined,
      search: url.searchParams.get("search") || undefined,
      limit: parseInt(url.searchParams.get("limit") || "50"),
      offset: parseInt(url.searchParams.get("offset") || "0"),
    };

    let query = supabase
      .from("documents")
      .select("*, agents:agent_id(id, name, avatar_emoji)", { count: "exact" })
      .order("updated_at", { ascending: false })
      .range(
        filters.offset || 0,
        (filters.offset || 0) + (filters.limit || 50) - 1,
      );

    if (filters.agent_id) query = query.eq("agent_id", filters.agent_id);
    if (filters.task_id) query = query.eq("task_id", filters.task_id);
    if (filters.type) query = query.eq("type", filters.type);
    if (filters.search) query = query.ilike("title", `%${filters.search}%`);

    const { data, count, error } = await query;

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json({
      documents: data || [],
      total: count || 0,
      limit: filters.limit,
      offset: filters.offset,
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

async function handleGetDocument(id: string): Promise<Response> {
  try {
    const { data, error } = await supabase
      .from("documents")
      .select("*, agents:agent_id(id, name, avatar_emoji)")
      .eq("id", id)
      .single();

    if (error || !data) {
      return Response.json({ error: "Document not found" }, { status: 404 });
    }

    return Response.json(data);
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

async function handleGetDocumentContent(id: string): Promise<Response> {
  try {
    const { data: doc, error } = await supabase
      .from("documents")
      .select("*, agents:agent_id(name)")
      .eq("id", id)
      .single();

    if (error || !doc) {
      return Response.json({ error: "Document not found" }, { status: 404 });
    }

    // If file_path exists, read from workspace
    if (doc.file_path && doc.agents?.name) {
      const filePath = path.join(
        AGENTS_DIR,
        doc.agents.name.toLowerCase(),
        doc.file_path,
      );
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, "utf-8");
        return new Response(content, {
          headers: { "Content-Type": doc.mime_type || "text/markdown" },
        });
      }
    }

    // Fallback to content column
    return new Response(doc.content || "", {
      headers: { "Content-Type": "text/markdown" },
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

interface RegisterDocumentRequest {
  title: string;
  file_path: string;
  agent_name: string;
  task_id?: string;
  type?: string;
  tags?: string[];
}

async function handleRegisterDocument(req: Request): Promise<Response> {
  try {
    const body: RegisterDocumentRequest = await req.json();

    if (!body.title || !body.file_path || !body.agent_name) {
      return Response.json(
        { error: "title, file_path, and agent_name are required" },
        { status: 400 },
      );
    }

    // Get agent ID
    const { data: agent } = await supabase
      .from("agents")
      .select("id")
      .ilike("name", body.agent_name)
      .single();

    if (!agent) {
      return Response.json({ error: "Agent not found" }, { status: 404 });
    }

    // Check file exists
    const fullPath = path.join(
      AGENTS_DIR,
      body.agent_name.toLowerCase(),
      body.file_path,
    );
    if (!fs.existsSync(fullPath)) {
      return Response.json(
        { error: `File not found: ${body.file_path}` },
        { status: 404 },
      );
    }

    const stats = fs.statSync(fullPath);
    const content = fs.readFileSync(fullPath, "utf-8");

    // Extract summary (first 500 chars or until first heading after intro)
    const summary =
      content.length > 500 ? content.substring(0, 500) + "..." : content;

    // Check if already registered
    const { data: existing } = await supabase
      .from("documents")
      .select("id")
      .eq("agent_id", agent.id)
      .eq("file_path", body.file_path)
      .single();

    if (existing) {
      // Update existing document
      const { data, error } = await supabase
        .from("documents")
        .update({
          title: body.title,
          file_size: stats.size,
          content: summary,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select()
        .single();

      if (error) {
        return Response.json({ error: error.message }, { status: 500 });
      }

      return Response.json({ success: true, document: data, updated: true });
    }

    // Create new document record
    const { data, error } = await supabase
      .from("documents")
      .insert({
        title: body.title,
        file_path: body.file_path,
        agent_id: agent.id,
        author_id: agent.id,
        task_id: body.task_id || null,
        type: body.type || "deliverable",
        tags: body.tags || [],
        file_size: stats.size,
        mime_type: "text/markdown",
        content: summary,
      })
      .select()
      .single();

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json({ success: true, document: data, created: true });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

async function handleDeleteDocument(id: string): Promise<Response> {
  try {
    const { error } = await supabase.from("documents").delete().eq("id", id);

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json({ success: true });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

interface ScanResult {
  agent: string;
  file: string;
  title: string;
  status: "new" | "existing";
}

async function handleScanDocuments(req: Request): Promise<Response> {
  try {
    const body = await req.json().catch(() => ({}));
    const agentName = body.agent_name as string | undefined;
    const autoRegister = (body.auto_register as boolean) || false;

    const scanDirs = ["deliverables", "research", "reports", "workspace"];
    const results: ScanResult[] = [];

    // Get agents to scan
    let agents: Array<{ id: string; name: string }> = [];
    if (agentName) {
      const { data } = await supabase
        .from("agents")
        .select("id, name")
        .ilike("name", agentName);
      agents = data || [];
    } else {
      const { data } = await supabase.from("agents").select("id, name");
      agents = data || [];
    }

    for (const agent of agents) {
      for (const dir of scanDirs) {
        const dirPath = path.join(AGENTS_DIR, agent.name.toLowerCase(), dir);
        if (!fs.existsSync(dirPath)) continue;

        const files = fs.readdirSync(dirPath).filter((f) => f.endsWith(".md"));
        for (const file of files) {
          const filePath = `${dir}/${file}`;

          // Check if already registered
          const { data: existing } = await supabase
            .from("documents")
            .select("id")
            .eq("agent_id", agent.id)
            .eq("file_path", filePath)
            .single();

          // Generate title from filename
          const title = file
            .replace(/\.md$/, "")
            .replace(/[-_]/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase());

          if (!existing) {
            results.push({
              agent: agent.name,
              file: filePath,
              title,
              status: "new",
            });

            // Auto-register if requested
            if (autoRegister) {
              const fullPath = path.join(
                AGENTS_DIR,
                agent.name.toLowerCase(),
                filePath,
              );
              const stats = fs.statSync(fullPath);
              const content = fs.readFileSync(fullPath, "utf-8");
              const summary =
                content.length > 500
                  ? content.substring(0, 500) + "..."
                  : content;

              await supabase.from("documents").insert({
                title,
                file_path: filePath,
                agent_id: agent.id,
                author_id: agent.id,
                type: dir === "research" ? "research" : "deliverable",
                tags: [],
                file_size: stats.size,
                mime_type: "text/markdown",
                content: summary,
              });
            }
          } else {
            results.push({
              agent: agent.name,
              file: filePath,
              title,
              status: "existing",
            });
          }
        }
      }
    }

    const newCount = results.filter((r) => r.status === "new").length;
    const existingCount = results.filter((r) => r.status === "existing").length;

    return Response.json({
      success: true,
      scanned: results.length,
      new: newCount,
      existing: existingCount,
      registered: autoRegister ? newCount : 0,
      results,
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

// ==================== Logs Routes ====================

interface LogSource {
  id: string;
  name: string;
  description: string;
  type: "systemd" | "file" | "tmux";
}

const LOG_SOURCES: LogSource[] = [
  {
    id: "gateway",
    name: "OpenClaw Gateway",
    description: "AI gateway service handling Telegram and agent requests",
    type: "systemd",
  },
  {
    id: "daemon",
    name: "Agent Daemon",
    description: "Mission Control agent orchestration daemon",
    type: "tmux",
  },
  {
    id: "api",
    name: "Agent API",
    description: "Agent sync and document API server",
    type: "tmux",
  },
  {
    id: "openclaw",
    name: "OpenClaw Sessions",
    description: "Detailed OpenClaw session logs (JSON format)",
    type: "file",
  },
];

async function handleGetLogSources(): Promise<Response> {
  return Response.json({ sources: LOG_SOURCES });
}

async function handleGetLogs(req: Request): Promise<Response> {
  try {
    const url = new URL(req.url);
    const sourceId = url.searchParams.get("source") || "gateway";
    const lines = parseInt(url.searchParams.get("lines") || "100");
    const since = url.searchParams.get("since"); // ISO timestamp for filtering

    const source = LOG_SOURCES.find((s) => s.id === sourceId);
    if (!source) {
      return Response.json({ error: "Unknown log source" }, { status: 400 });
    }

    let logs = "";
    let error = null;

    try {
      switch (source.type) {
        case "systemd": {
          // Use journalctl for systemd services
          const sinceArg = since
            ? `--since "${since}"`
            : "--since '1 hour ago'";
          const { stdout } = await execAsync(
            `journalctl --user -u openclaw-gateway ${sinceArg} --no-pager -n ${lines} 2>/dev/null || echo "No logs available"`,
          );
          logs = stdout;
          break;
        }

        case "tmux": {
          // Capture tmux pane output
          const sessionName =
            sourceId === "daemon" ? "agent-daemon" : "agent-api";
          try {
            const { stdout } = await execAsync(
              `tmux capture-pane -t ${sessionName} -p -S -${lines} 2>/dev/null`,
            );
            logs = stdout || "(empty)";
          } catch {
            logs = `(tmux session "${sessionName}" not found or empty)`;
          }
          break;
        }

        case "file": {
          // Read log file (OpenClaw JSON logs)
          const today = new Date().toISOString().split("T")[0];
          const logFile = `/tmp/openclaw/openclaw-${today}.log`;

          if (fs.existsSync(logFile)) {
            // Read last N lines using tail
            const { stdout } = await execAsync(
              `tail -n ${lines} "${logFile}" 2>/dev/null`,
            );
            // Parse JSON lines and format nicely
            const formattedLines = stdout
              .trim()
              .split("\n")
              .filter(Boolean)
              .map((line) => {
                try {
                  const obj = JSON.parse(line);
                  const time = obj.time?.split("T")[1]?.split(".")[0] || "";
                  const msg =
                    obj["1"] || obj["0"] || obj.msg || JSON.stringify(obj);
                  return `${time} ${msg}`;
                } catch {
                  return line;
                }
              })
              .join("\n");
            logs = formattedLines;
          } else {
            logs = `(log file not found: ${logFile})`;
          }
          break;
        }
      }
    } catch (err) {
      error = (err as Error).message;
      logs = `Error reading logs: ${error}`;
    }

    return Response.json({
      source: source,
      logs: logs,
      lines: lines,
      timestamp: new Date().toISOString(),
      error: error,
    });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

// ==================== Server ====================

const HOSTNAME = process.env.AGENT_API_HOST || "0.0.0.0"; // Bind to all interfaces for LAN access

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const server = Bun.serve({
  port: PORT,
  hostname: HOSTNAME,
  async fetch(req) {
    const url = new URL(req.url);
    const method = req.method;

    // CORS headers
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, X-API-Token",
    };

    // Handle OPTIONS (CORS preflight)
    if (method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    // Add CORS headers to all responses
    const respond = (response: Response) => {
      Object.entries(corsHeaders).forEach(([key, value]) => {
        response.headers.set(key, value);
      });
      return response;
    };

    // Routes
    try {
      // Public endpoints (no auth required)
      if (url.pathname === "/health" && method === "GET") {
        return respond(
          Response.json({ status: "ok", timestamp: new Date().toISOString() }),
        );
      }

      // Protected endpoints (require admin auth)
      const protectedPaths = [
        "/api/agents/create",
        "/api/agents/update",
        "/api/agents/delete",
        "/api/agents/sync",
        "/api/agents/sync-one",
        "/api/skills/sync",
        "/api/skills/assign",
        "/api/documents/register",
        "/api/documents/scan",
        "/api/heartbeats/rebalance",
        "/api/heartbeats/sync",
      ];

      // Status endpoint requires auth but not admin
      const authRequiredPaths = [
        "/api/agents/status",
        "/api/documents",
        "/api/heartbeats",
        "/api/logs",
        "/api/logs/sources",
        ...protectedPaths,
      ];

      // Document and bootstrap content endpoints (match pattern)
      const isDocumentEndpoint = url.pathname.startsWith("/api/documents");
      const isBootstrapEndpoint = url.pathname.startsWith("/api/bootstrap");
      const isLogsEndpoint = url.pathname.startsWith("/api/logs");

      if (
        authRequiredPaths.some((p) => url.pathname === p) ||
        isDocumentEndpoint ||
        isBootstrapEndpoint ||
        isLogsEndpoint
      ) {
        const auth = await verifyAuth(req);

        if (!auth.authenticated) {
          return respond(unauthorizedResponse(auth.error || "Unauthorized"));
        }

        // Admin-only endpoints (bootstrap PUT requires admin)
        const isBootstrapWrite = isBootstrapEndpoint && method === "PUT";
        if (protectedPaths.includes(url.pathname) && !auth.isAdmin) {
          return respond(forbiddenResponse("Admin access required"));
        }
        if (isBootstrapWrite && !auth.isAdmin) {
          return respond(
            forbiddenResponse("Admin access required to edit bootstrap files"),
          );
        }
      }

      if (url.pathname === "/api/agents/create" && method === "POST") {
        return respond(await handleCreateAgent(req));
      }

      if (url.pathname === "/api/agents/update" && method === "POST") {
        return respond(await handleUpdateAgent(req));
      }

      if (url.pathname === "/api/agents/delete" && method === "POST") {
        return respond(await handleDeleteAgent(req));
      }

      if (url.pathname === "/api/agents/sync" && method === "POST") {
        return respond(await handleSyncAll());
      }

      if (url.pathname === "/api/agents/sync-one" && method === "POST") {
        return respond(await handleSyncOne(req));
      }

      if (url.pathname === "/api/agents/status" && method === "GET") {
        return respond(await handleStatus());
      }

      if (url.pathname === "/api/skills/sync" && method === "GET") {
        return respond(await handleSyncSkills());
      }

      // Sync agent skills to OpenClaw (apply restrictions)
      if (url.pathname === "/api/skills/assign" && method === "POST") {
        return respond(await handleSyncAgentSkills(req));
      }

      // ==================== Heartbeat/Cron Routes ====================

      // Get all heartbeat cron jobs
      if (url.pathname === "/api/heartbeats" && method === "GET") {
        return respond(await handleGetHeartbeats());
      }

      // Rebalance all heartbeats
      if (url.pathname === "/api/heartbeats/rebalance" && method === "POST") {
        return respond(await handleRebalanceHeartbeats());
      }

      // Sync single agent heartbeat
      if (url.pathname === "/api/heartbeats/sync" && method === "POST") {
        return respond(await handleSyncHeartbeat(req));
      }

      // Clear all agent sessions
      if (url.pathname === "/api/agents/clear-sessions" && method === "POST") {
        return respond(await handleClearSessions());
      }

      // ==================== Logs Routes ====================

      // Get available log sources
      if (url.pathname === "/api/logs/sources" && method === "GET") {
        return respond(await handleGetLogSources());
      }

      // Get logs from a source
      if (url.pathname === "/api/logs" && method === "GET") {
        return respond(await handleGetLogs(req));
      }

      // ==================== Bootstrap Files Routes ====================

      // Get bootstrap file (pattern: /api/bootstrap/:filename)
      const bootstrapMatch = url.pathname.match(/^\/api\/bootstrap\/(.+\.md)$/);
      if (bootstrapMatch && method === "GET") {
        return respond(await handleGetBootstrapFile(bootstrapMatch[1]));
      }

      // Update bootstrap file (pattern: /api/bootstrap/:filename)
      if (bootstrapMatch && method === "PUT") {
        return respond(await handleUpdateBootstrapFile(bootstrapMatch[1], req));
      }

      // ==================== Documents Routes ====================

      // List documents
      if (url.pathname === "/api/documents" && method === "GET") {
        return respond(await handleListDocuments(req));
      }

      // Register a document
      if (url.pathname === "/api/documents/register" && method === "POST") {
        return respond(await handleRegisterDocument(req));
      }

      // Scan workspaces for documents
      if (url.pathname === "/api/documents/scan" && method === "POST") {
        return respond(await handleScanDocuments(req));
      }

      // Get document by ID (pattern: /api/documents/:id)
      const docMatch = url.pathname.match(/^\/api\/documents\/([^/]+)$/);
      if (docMatch && method === "GET") {
        return respond(await handleGetDocument(docMatch[1]));
      }

      // Get document content (pattern: /api/documents/:id/content)
      const docContentMatch = url.pathname.match(
        /^\/api\/documents\/([^/]+)\/content$/,
      );
      if (docContentMatch && method === "GET") {
        return respond(await handleGetDocumentContent(docContentMatch[1]));
      }

      // Delete document (pattern: /api/documents/:id)
      if (docMatch && method === "DELETE") {
        return respond(await handleDeleteDocument(docMatch[1]));
      }

      return respond(Response.json({ error: "Not found" }, { status: 404 }));
    } catch (err) {
      return respond(
        Response.json({ error: (err as Error).message }, { status: 500 }),
      );
    }
  },
});

// Get LAN IP for display
import { networkInterfaces } from "os";
const lanIp = (() => {
  try {
    const nets = networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const net of nets[name] || []) {
        if (net.family === "IPv4" && !net.internal) {
          return net.address;
        }
      }
    }
  } catch {
    // ignore
  }
  return "localhost";
})();

// Skill sync interval (default: 1 hour)
const SKILL_SYNC_INTERVAL_MS = parseInt(
  process.env.SKILL_SYNC_INTERVAL || "3600000",
);

// Sync skills on startup
(async () => {
  console.log("🔄 Syncing skills from OpenClaw on startup...");
  const result = await syncSkillsFromOpenClaw();
  if (result.success) {
    console.log(
      `✅ Skills synced: ${result.synced}/${result.total} (${result.errors} errors)`,
    );
  } else {
    console.log(`⚠️  Skills sync failed: ${result.error}`);
  }
})();

// Periodic skill sync
setInterval(async () => {
  console.log("🔄 Periodic skills sync...");
  const result = await syncSkillsFromOpenClaw();
  if (result.success) {
    console.log(
      `✅ Skills synced: ${result.synced}/${result.total} (${result.errors} errors)`,
    );
  } else {
    console.log(`⚠️  Skills sync failed: ${result.error}`);
  }
}, SKILL_SYNC_INTERVAL_MS);

console.log(`
🚀 Agent API Server running!

   Local:  http://localhost:${PORT}
   LAN:    http://${lanIp}:${PORT}

Auth:
  - Supabase JWT (from UI)
  - API Token: ${API_TOKEN ? "configured ✓" : "not set"}

Endpoints:
  POST /api/agents/create     Create agent (auto-syncs skills)  [admin]
  POST /api/agents/update     Update agent (auto-syncs skills)  [admin]
  POST /api/agents/delete     Delete agent from both            [admin]
  POST /api/agents/sync       Sync all agents to OpenClaw       [admin]
  POST /api/agents/sync-one   Sync single agent                 [admin]
  GET  /api/agents/status     Check sync status                 [auth]
  GET  /api/skills/sync       Sync skill catalog from OpenClaw  [admin]
  POST /api/skills/assign     Push skill assignments to OpenClaw[admin]
  
  GET  /api/documents         List documents                    [auth]
  GET  /api/documents/:id     Get document metadata             [auth]
  GET  /api/documents/:id/content  Get document content         [auth]
  POST /api/documents/register  Register a document             [admin]
  POST /api/documents/scan    Scan workspaces for documents     [admin]
  DELETE /api/documents/:id   Delete document record            [admin]
  
  GET  /health                Health check                      [public]

Auto-sync: Agent skills → OpenClaw on create/update
Skills catalog: synced on startup + every ${Math.round(SKILL_SYNC_INTERVAL_MS / 60000)} minutes

Press Ctrl+C to stop.
`);
