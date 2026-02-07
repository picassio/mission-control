/**
 * Agent CRUD handlers: create, update, delete, sync.
 */

import * as fs from "fs";
import * as path from "path";
import {
  supabase, json, error, success, safe, findAgent, reloadGateway,
} from "./helpers";
import {
  readConfig as readOpenClawConfig,
  writeConfig as writeOpenClawConfig,
} from "../shared/openclaw";
import { AGENTS_DIR } from "../shared/workspace";
import { createWorkspace, updateSoulFile, updateIdentityFile, archiveWorkspace } from "./workspace";
import { addAgentToOpenClaw, removeAgentFromOpenClaw } from "./openclaw-sync";
import { syncAgentSkillsToOpenClaw } from "./skills";
import { syncAgentHeartbeat, deleteAgentHeartbeat, rebalanceAllHeartbeats } from "./heartbeat";

// ── Create ──────────────────────────────────────────────

export const handleCreateAgent = safe(async (req: Request) => {
  const body = await req.json();
  if (!body.name) return error("Name is required", 400);

  const existing = await findAgent({ name: body.name });
  if (existing) return error("Agent already exists", 409);

  const { data: agent, error: err } = await supabase.from("agents").insert({
    name: body.name,
    role: body.role || "Agent",
    description: body.description || `${body.name} - AI Agent`,
    status: "idle",
    level: "specialist",
    session_key: `agent_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`,
    avatar_emoji: body.avatar_emoji || "🤖",
    color: body.color || `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, "0")}`,
    specialties: [],
    heartbeat_cron_offset: Math.floor(Math.random() * 60),
    soul: body.soul || null,
    skills: body.skills || ["mission-control"],
    model_config: body.model_config || { primary: "kimi-coding/k2p5" },
    is_default: body.is_default || false,
    heartbeat_interval: body.heartbeat_interval || 900,
    metadata: {},
  }).select().single();

  if (err) return error(err.message);

  const agentId = agent.name.toLowerCase();
  const workspacePath = createWorkspace(agent.name, body.soul, { role: body.role, emoji: body.avatar_emoji });
  addAgentToOpenClaw(agentId, workspacePath, body.is_default || false);

  const skillsSync = await syncAgentSkillsToOpenClaw(agent.name);
  const reloaded = await reloadGateway();
  const heartbeatSync = await rebalanceAllHeartbeats();

  return json({
    success: true, agent, workspace: workspacePath,
    gatewayReloaded: reloaded, skillsSynced: skillsSync.success,
    heartbeatsSynced: heartbeatSync.success, heartbeatsUpdated: heartbeatSync.updated,
  });
});

// ── Update ──────────────────────────────────────────────

export const handleUpdateAgent = safe(async (req: Request) => {
  const body = await req.json();
  if (!body.id) return error("Agent ID is required", 400);

  const current = await findAgent({ id: body.id });
  if (!current) return error("Agent not found", 404);

  // Build updates from body fields
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  for (const key of ["name", "role", "description", "soul", "skills", "model_config", "is_default", "heartbeat_interval", "avatar_emoji", "color", "metadata"]) {
    if ((body as Record<string, unknown>)[key] !== undefined) {
      updates[key] = (body as Record<string, unknown>)[key];
    }
  }

  const { data: agent, error: err } = await supabase
    .from("agents").update(updates).eq("id", body.id).select().single();
  if (err) return error(err.message);

  // Update workspace files
  if (body.soul !== undefined) {
    updateSoulFile(current.name as string, body.soul);
  }

  if (body.metadata !== undefined || body.name !== undefined || body.role !== undefined || body.avatar_emoji !== undefined) {
    const meta = ((body.metadata || agent.metadata) as { creature?: string; vibe?: string } | null);
    updateIdentityFile(current.name as string, {
      name: body.name || agent.name, role: body.role || agent.role,
      emoji: body.avatar_emoji || agent.avatar_emoji,
      creature: meta?.creature, vibe: meta?.vibe,
    });
  }

  // Handle rename
  if (body.name && body.name !== current.name) {
    const oldPath = path.join(AGENTS_DIR, (current.name as string).toLowerCase());
    const newPath = path.join(AGENTS_DIR, body.name.toLowerCase());
    if (fs.existsSync(oldPath)) fs.renameSync(oldPath, newPath);
    removeAgentFromOpenClaw((current.name as string).toLowerCase());
    addAgentToOpenClaw(body.name.toLowerCase(), newPath, body.is_default || false);
  }

  // Handle default change
  if (body.is_default !== undefined) {
    const config = readOpenClawConfig();
    const agentId = (body.name || current.name as string).toLowerCase();
    if (config.agents?.list) {
      config.agents.list.forEach((a) => { a.default = a.id === agentId && body.is_default; });
      writeOpenClawConfig(config);
    }
    if (body.is_default) {
      await supabase.from("agents").update({ is_default: false }).neq("id", body.id);
    }
  }

  // Sync skills if changed
  let skillsSynced = false;
  if (body.skills !== undefined) {
    const result = await syncAgentSkillsToOpenClaw(body.name || current.name as string);
    skillsSynced = result.success;
  }

  // Sync heartbeat if interval/name changed
  let heartbeatSynced = false;
  if (body.heartbeat_interval !== undefined || (body.name && body.name !== current.name)) {
    const result = await syncAgentHeartbeat(
      body.name || current.name as string,
      body.heartbeat_interval || (current.heartbeat_interval as number) || 1800,
    );
    heartbeatSynced = result.success;
  }

  const reloaded = await reloadGateway();
  return json({ success: true, agent, gatewayReloaded: reloaded, skillsSynced, heartbeatSynced });
});

// ── Delete ──────────────────────────────────────────────

export const handleDeleteAgent = safe(async (req: Request) => {
  const body = await req.json();
  if (!body.id && !body.name) return error("Agent ID or name is required", 400);

  const agent = await findAgent(body);
  if (!agent) return error("Agent not found", 404);

  const { error: err } = await supabase.from("agents").delete().eq("id", agent.id);
  if (err) return error(err.message);

  const archivePath = archiveWorkspace(agent.name as string);
  removeAgentFromOpenClaw((agent.name as string).toLowerCase());
  const heartbeatDeleted = await deleteAgentHeartbeat(agent.name as string);
  const reloaded = await reloadGateway();
  const heartbeatRebalance = await rebalanceAllHeartbeats();

  return json({
    success: true, archived: archivePath, gatewayReloaded: reloaded,
    heartbeatDeleted, heartbeatsRebalanced: heartbeatRebalance.updated,
  });
});

// ── Sync All ────────────────────────────────────────────

export const handleSyncAll = safe(async () => {
  const { data: agents, error: err } = await supabase.from("agents")
    .select("id, name, role, description, soul, skills, model_config, is_default, heartbeat_interval");
  if (err) return error(err.message);

  const results = (agents || []).map((agent) => {
    try {
      const agentId = agent.name.toLowerCase();
      const workspacePath = createWorkspace(agent.name, agent.soul);
      addAgentToOpenClaw(agentId, workspacePath, agent.is_default);
      return { name: agent.name, synced: true };
    } catch (e) {
      return { name: agent.name, synced: false, error: (e as Error).message };
    }
  });

  const reloaded = await reloadGateway();
  return json({ success: true, results, gatewayReloaded: reloaded });
});

// ── Sync One ────────────────────────────────────────────

export const handleSyncOne = safe(async (req: Request) => {
  const body = await req.json();
  if (!body.id && !body.name) return error("Agent ID or name is required", 400);

  const agent = await findAgent(body);
  if (!agent) return error("Agent not found", 404);

  const agentId = (agent.name as string).toLowerCase();
  const workspacePath = createWorkspace(agent.name as string, agent.soul as string);
  addAgentToOpenClaw(agentId, workspacePath, agent.is_default as boolean);

  const reloaded = await reloadGateway();
  return json({ success: true, agent, workspace: workspacePath, gatewayReloaded: reloaded });
});

// ── Status ──────────────────────────────────────────────

export const handleStatus = safe(async () => {
  const { data: dbAgents } = await supabase.from("agents").select("name, status, is_default").order("name");
  const config = readOpenClawConfig();
  const ocAgents = config.agents?.list?.map((a) => a.id) || [];

  const agents = (dbAgents || []).map((a) => ({
    name: a.name, status: a.status, is_default: a.is_default,
    inOpenClaw: ocAgents.includes(a.name.toLowerCase()),
  }));

  let gatewayRunning = false;
  try {
    const { execAsync } = await import("./helpers");
    await execAsync("openclaw gateway status", { timeout: 5000 });
    gatewayRunning = true;
  } catch { gatewayRunning = false; }

  return json({ agents, openclawAgentCount: ocAgents.length, gatewayRunning });
});
