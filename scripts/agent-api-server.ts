#!/usr/bin/env bun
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
 *   POST /api/agents/create     - Create agent in DB + OpenClaw
 *   POST /api/agents/update     - Update agent and sync SOUL
 *   POST /api/agents/delete     - Delete agent from both systems
 *   POST /api/agents/sync       - Sync all agents to OpenClaw
 *   POST /api/agents/sync-one   - Sync single agent to OpenClaw
 *   GET  /api/agents/status     - Check sync status
 *   GET  /api/skills/sync       - Sync skills from OpenClaw
 *   GET  /health                - Health check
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
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const OPENCLAW_CONFIG = path.join(
  process.env.HOME || "~",
  ".openclaw",
  "openclaw.json",
);
const AGENTS_DIR = process.env.AGENTS_DIR || path.join(process.cwd(), "agents");

// Optional: API token for script access (alternative to JWT)
const API_TOKEN = process.env.AGENT_API_TOKEN;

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
  
  if (!authHeader) {
    // Check for API token (for script access)
    if (API_TOKEN) {
      const tokenHeader = req.headers.get("X-API-Token");
      if (tokenHeader === API_TOKEN) {
        return { authenticated: true, isAdmin: true };
      }
    }
    return { authenticated: false, isAdmin: false, error: "Missing Authorization header" };
  }

  // Extract Bearer token
  const token = authHeader.replace("Bearer ", "");
  if (!token) {
    return { authenticated: false, isAdmin: false, error: "Invalid Authorization header" };
  }

  // Check if it's the API token
  if (API_TOKEN && token === API_TOKEN) {
    return { authenticated: true, isAdmin: true };
  }

  // Verify JWT with Supabase
  if (!supabaseAuth) {
    return { authenticated: false, isAdmin: false, error: "Auth not configured" };
  }

  try {
    const { data: { user }, error } = await supabaseAuth.auth.getUser(token);
    
    if (error || !user) {
      return { authenticated: false, isAdmin: false, error: error?.message || "Invalid token" };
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
    return { authenticated: false, isAdmin: false, error: (err as Error).message };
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

function createWorkspace(agentName: string, soul?: string): string {
  const workspacePath = path.join(AGENTS_DIR, agentName.toLowerCase());

  // Create directories
  fs.mkdirSync(path.join(workspacePath, "memory", "daily"), {
    recursive: true,
  });

  // Create/link HEARTBEAT.md
  const heartbeatPath = path.join(workspacePath, "HEARTBEAT.md");
  if (!fs.existsSync(heartbeatPath)) {
    const sharedHeartbeat = path.join(AGENTS_DIR, "HEARTBEAT.md");
    if (fs.existsSync(sharedHeartbeat)) {
      try {
        fs.symlinkSync("../HEARTBEAT.md", heartbeatPath);
      } catch {
        // Symlink might already exist
      }
    }
  }

  // Create SOUL.md
  const soulPath = path.join(workspacePath, "SOUL.md");
  const soulContent =
    soul ||
    `# ${agentName}

## Identity
**Name:** ${agentName}
**System:** Mission Control

You are ${agentName}, an AI agent in the Mission Control task management system.

## Personality
- Helpful and proactive
- Clear and concise communication
- Detail-oriented

## Responsibilities
- Complete assigned tasks efficiently
- Collaborate with other agents when needed
- Report progress and blockers promptly
- **Always post results before marking tasks done**

## Communication Style
Professional, clear, and concise.

---

## Mission Control Commands

You interact with Mission Control using the \`mc\` CLI:

### Check Your Work
\`\`\`bash
# See tasks assigned to you
mc tasks --mine --agent ${agentName}

# Check if anyone @mentioned you
mc mentions --agent ${agentName}

# View recent activity
mc activity --limit 10
\`\`\`

### Working on Tasks
\`\`\`bash
# View task details
mc task <task-id>

# View task messages/discussion  
mc messages --task <task-id>

# Update task status
mc task <task-id> --status in_progress

# Post a message/update
mc message --task <task-id> --content "Your update here" --agent ${agentName}

# Mark task complete (AFTER posting results!)
mc task <task-id> --status done
\`\`\`

### Collaboration
\`\`\`bash
# @mention another agent
mc message --task <task-id> --content "@Jarvis need your input" --agent ${agentName}

# Create a new task
mc task create --title "Task title" --priority medium --assignee AgentName
\`\`\`

---

## Work Protocol

1. **Check mentions first** - Someone may be waiting for you
2. **Update status** when you start working  
3. **Post progress** as you work
4. **Always post results** before marking done
5. **@mention others** when you need help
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

function updateSoulFile(agentName: string, soul: string): void {
  const soulPath = path.join(AGENTS_DIR, agentName.toLowerCase(), "SOUL.md");
  if (fs.existsSync(path.dirname(soulPath))) {
    fs.writeFileSync(soulPath, soul);
  }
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
    const workspacePath = createWorkspace(agent.name, body.soul);
    addAgentToOpenClaw(agentId, workspacePath, body.is_default || false);

    // Reload gateway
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

    const reloaded = await reloadGateway();

    return Response.json({
      success: true,
      agent,
      gatewayReloaded: reloaded,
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

    const reloaded = await reloadGateway();

    return Response.json({
      success: true,
      archived: archivePath,
      gatewayReloaded: reloaded,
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
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-API-Token",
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
      ];

      // Status endpoint requires auth but not admin
      const authRequiredPaths = ["/api/agents/status", ...protectedPaths];

      if (authRequiredPaths.some(p => url.pathname === p)) {
        const auth = await verifyAuth(req);
        
        if (!auth.authenticated) {
          return respond(unauthorizedResponse(auth.error || "Unauthorized"));
        }

        // Admin-only endpoints
        if (protectedPaths.includes(url.pathname) && !auth.isAdmin) {
          return respond(forbiddenResponse("Admin access required"));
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
setInterval(
  async () => {
    console.log("🔄 Periodic skills sync...");
    const result = await syncSkillsFromOpenClaw();
    if (result.success) {
      console.log(
        `✅ Skills synced: ${result.synced}/${result.total} (${result.errors} errors)`,
      );
    } else {
      console.log(`⚠️  Skills sync failed: ${result.error}`);
    }
  },
  SKILL_SYNC_INTERVAL_MS,
);

console.log(`
🚀 Agent API Server running!

   Local:  http://localhost:${PORT}
   LAN:    http://${lanIp}:${PORT}

Auth:
  - Supabase JWT (from UI)
  - API Token: ${API_TOKEN ? "configured ✓" : "not set"}

Endpoints:
  POST /api/agents/create     Create agent in DB + OpenClaw  [admin]
  POST /api/agents/update     Update agent and sync          [admin]
  POST /api/agents/delete     Delete agent from both         [admin]
  POST /api/agents/sync       Sync all agents to OpenClaw    [admin]
  POST /api/agents/sync-one   Sync single agent              [admin]
  GET  /api/agents/status     Check sync status              [auth]
  GET  /api/skills/sync       Sync skills from OpenClaw      [admin]
  GET  /health                Health check                   [public]

Skills sync: on startup + every ${Math.round(SKILL_SYNC_INTERVAL_MS / 60000)} minutes

Press Ctrl+C to stop.
`);
