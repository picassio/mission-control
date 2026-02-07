/**
 * Agent CRUD handlers: create, update, delete, sync.
 */

import * as fs from "fs";
import * as path from "path";
import {
  supabase, json, error, safe, findAgent, reloadGateway, execAsync,
} from "./helpers";
import {
  readConfig as readOpenClawConfig,
  writeConfig as writeOpenClawConfig,
} from "../shared/openclaw";
import { AGENTS_DIR } from "../shared/workspace";
import { createWorkspace, updateSoulFile, updateIdentityFile, archiveWorkspace } from "./workspace";
import { addAgentToOpenClaw, removeAgentFromOpenClaw } from "./openclaw-sync";
import { syncAgentSkillsToOpenClaw } from "./skills";

// ── Cron Sync ───────────────────────────────────────────

interface CronConfig {
  schedule: string;  // cron expression e.g. "0,30 * * * *"
  message: string;   // prompt message
  enabled?: boolean;
}

async function getExistingCron(agentName: string): Promise<{ id: string } | null> {
  try {
    const cronName = `${agentName.toLowerCase()}-heartbeat`;
    const { stdout } = await execAsync("openclaw cron list --json", { timeout: 10000 });
    const data = JSON.parse(stdout);
    const jobs = data.jobs || data || [];
    const job = jobs.find((j: Record<string, unknown>) => j.name === cronName);
    return job ? { id: job.id as string } : null;
  } catch {
    return null;
  }
}

async function syncAgentCron(agentName: string, cron: CronConfig | null): Promise<{ synced: boolean; action?: string }> {
  const cronName = `${agentName.toLowerCase()}-heartbeat`;
  const existing = await getExistingCron(agentName);

  // Remove cron if config is null/empty
  if (!cron || !cron.schedule) {
    if (existing) {
      try {
        await execAsync(`openclaw cron rm "${existing.id}"`, { timeout: 10000 });
        return { synced: true, action: "deleted" };
      } catch { return { synced: false, action: "delete-failed" }; }
    }
    return { synced: true, action: "none" };
  }

  // Escape message for shell
  const safeMsg = cron.message.replace(/"/g, '\\"').replace(/\$/g, '\\$');

  // Update existing or create new
  if (existing) {
    try {
      let cmd = `openclaw cron edit "${existing.id}" --cron "${cron.schedule}" --message "${safeMsg}"`;
      if (cron.enabled === false) cmd += " --disable";
      else cmd += " --enable";
      await execAsync(cmd, { timeout: 10000 });
      return { synced: true, action: "updated" };
    } catch { return { synced: false, action: "update-failed" }; }
  } else {
    try {
      await execAsync(
        `openclaw cron add --name "${cronName}" --agent "${agentName.toLowerCase()}" --session isolated --wake now --cron "${cron.schedule}" --message "${safeMsg}"`,
        { timeout: 10000 },
      );
      return { synced: true, action: "created" };
    } catch { return { synced: false, action: "create-failed" }; }
  }
}

async function deleteAgentCron(agentName: string): Promise<boolean> {
  const existing = await getExistingCron(agentName);
  if (!existing) return true;
  try {
    await execAsync(`openclaw cron rm "${existing.id}"`, { timeout: 10000 });
    return true;
  } catch { return false; }
}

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
    soul: body.soul || null,
    skills: body.skills || ["mission-control"],
    model_config: body.model_config || { primary: "kimi-coding/k2p5" },
    is_default: body.is_default || false,
    metadata: body.cron ? { cron: body.cron } : {},
  }).select().single();

  if (err) return error(err.message);

  const agentId = agent.name.toLowerCase();
  const workspacePath = createWorkspace(agent.name, body.soul, { role: body.role, emoji: body.avatar_emoji });
  addAgentToOpenClaw(agentId, workspacePath, body.is_default || false);

  const skillsSync = await syncAgentSkillsToOpenClaw(agent.name);
  const cronSync = body.cron ? await syncAgentCron(agent.name, body.cron) : { synced: true, action: "none" };
  const reloaded = await reloadGateway();

  return json({
    success: true, agent, workspace: workspacePath,
    gatewayReloaded: reloaded, skillsSynced: skillsSync.success,
    cronSynced: cronSync.synced, cronAction: cronSync.action,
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
  for (const key of ["name", "role", "description", "soul", "skills", "model_config", "is_default", "avatar_emoji", "color", "metadata"]) {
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

  // Sync cron if changed
  let cronSync = { synced: true, action: "none" };
  if (body.cron !== undefined) {
    cronSync = await syncAgentCron(body.name || current.name as string, body.cron);
  }

  const reloaded = await reloadGateway();
  return json({ success: true, agent, gatewayReloaded: reloaded, skillsSynced, cronSynced: cronSync.synced, cronAction: cronSync.action });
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
  await deleteAgentCron(agent.name as string);
  const reloaded = await reloadGateway();

  return json({ success: true, archived: archivePath, gatewayReloaded: reloaded });
});

// ── Sync All ────────────────────────────────────────────

export const handleSyncAll = safe(async () => {
  const { data: agents, error: err } = await supabase.from("agents")
    .select("id, name, role, description, soul, skills, model_config, is_default");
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

// ── Clear Sessions ──────────────────────────────────────

export const handleClearSessions = safe(async () => {
  const openclawAgentsDir = path.join(process.env.HOME || "~", ".openclaw", "agents");
  const cleared: string[] = [];
  const errs: string[] = [];

  for (const name of fs.readdirSync(openclawAgentsDir)) {
    const sessionsFile = path.join(openclawAgentsDir, name, "sessions", "sessions.json");
    if (fs.existsSync(sessionsFile)) {
      try { fs.writeFileSync(sessionsFile, "{}"); cleared.push(name); }
      catch (e) { errs.push(`${name}: ${(e as Error).message}`); }
    }
  }

  try { await execAsync("systemctl --user restart openclaw-gateway"); }
  catch { errs.push("Failed to restart gateway"); }

  return json({ success: true, cleared, errors: errs.length ? errs : undefined, message: `Cleared sessions for ${cleared.length} agents` });
});
