/**
 * Heartbeat/cron management: staggered scheduling for agents.
 */

import * as fs from "fs";
import * as path from "path";
import { supabase, execAsync, json, error, safe, requireAgent } from "./helpers";

// ── Cron Helpers ────────────────────────────────────────

interface CronJob {
  id: string;
  name: string;
  agentId: string;
  schedule: { kind: string; expr?: string; every?: string };
  enabled: boolean;
}

async function getCronJobs(): Promise<CronJob[]> {
  try {
    const { stdout } = await execAsync("openclaw cron list --json", { timeout: 10000 });
    const parsed = JSON.parse(stdout);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    try {
      const { stdout } = await execAsync("openclaw cron list", { timeout: 10000 });
      const jobs: CronJob[] = [];
      for (const line of stdout.split("\n").slice(1)) {
        const match = line.match(/^(\S+)\s+(\S+-heartbeat)\s+(?:cron|every)\s+(.+?)\s+/);
        if (match) {
          const agentMatch = match[2].match(/^(\w+)-heartbeat$/);
          if (agentMatch) {
            jobs.push({ id: match[1], name: match[2], agentId: agentMatch[1], schedule: { kind: "cron", expr: match[3] }, enabled: true });
          }
        }
      }
      return jobs;
    } catch { return []; }
  }
}

function calculateStaggeredCron(agentIndex: number, totalAgents: number, intervalMinutes: number): string {
  const offsetMinutes = Math.floor((intervalMinutes / totalAgents) * agentIndex);
  const occurrencesPerHour = Math.floor(60 / intervalMinutes);
  const minutes: number[] = [];
  for (let i = 0; i < occurrencesPerHour; i++) {
    minutes.push((offsetMinutes + i * intervalMinutes) % 60);
  }
  return `${[...new Set(minutes)].sort((a, b) => a - b).join(",")} * * * *`;
}

// ── Sync Functions ──────────────────────────────────────

export async function syncAgentHeartbeat(
  agentName: string,
  intervalSeconds: number,
  cronOffset?: number,
): Promise<{ success: boolean; cronId?: string; schedule?: string; error?: string }> {
  const agentId = agentName.toLowerCase();
  const jobName = `${agentId}-heartbeat`;
  const intervalMinutes = Math.max(15, Math.round(intervalSeconds / 60));

  try {
    const jobs = await getCronJobs();
    const existingJob = jobs.find((j) => j.name === jobName || j.agentId === agentId);

    const { data: agents } = await supabase
      .from("agents").select("name").order("created_at");

    const totalAgents = agents?.length || 1;
    const agentIndex = agents?.findIndex((a) => a.name.toLowerCase() === agentId) ?? 0;
    const cronExpr = calculateStaggeredCron(cronOffset ?? agentIndex, totalAgents, intervalMinutes);

    if (existingJob) {
      await execAsync(`openclaw cron edit ${existingJob.id} --cron "${cronExpr}"`, { timeout: 10000 });
      console.log(`📅 Updated heartbeat for ${agentId}: ${cronExpr}`);
      return { success: true, cronId: existingJob.id, schedule: cronExpr };
    } else {
      const { stdout } = await execAsync(
        `openclaw cron add --name "${jobName}" --agent ${agentId} --cron "${cronExpr}" --message "Check Mission Control: mc tasks --mine --agent ${agentId}. Work on assigned tasks or reply HEARTBEAT_OK." --session isolated`,
        { timeout: 10000 },
      );
      const idMatch = stdout.match(/"id":\s*"([^"]+)"/);
      console.log(`📅 Created heartbeat for ${agentId}: ${cronExpr}`);
      return { success: true, cronId: idMatch?.[1], schedule: cronExpr };
    }
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

export async function deleteAgentHeartbeat(agentName: string): Promise<boolean> {
  const agentId = agentName.toLowerCase();
  try {
    const jobs = await getCronJobs();
    const job = jobs.find((j) => j.name === `${agentId}-heartbeat` || j.agentId === agentId);
    if (job) await execAsync(`openclaw cron rm ${job.id}`, { timeout: 10000 });
    return true;
  } catch { return false; }
}

export async function rebalanceAllHeartbeats(): Promise<{
  success: boolean; updated: number; errors: string[];
}> {
  const errors: string[] = [];
  let updated = 0;

  const { data: agents } = await supabase
    .from("agents").select("name, heartbeat_interval, heartbeat_cron_offset").order("created_at");

  if (!agents?.length) return { success: true, updated: 0, errors: [] };

  for (let i = 0; i < agents.length; i++) {
    const a = agents[i];
    const result = await syncAgentHeartbeat(a.name, a.heartbeat_interval || 1800, i);
    if (result.success) {
      updated++;
      await supabase.from("agents").update({ heartbeat_cron_offset: i }).ilike("name", a.name);
    } else {
      errors.push(`${a.name}: ${result.error}`);
    }
  }

  return { success: errors.length === 0, updated, errors };
}

// ── Route Handlers ──────────────────────────────────────

export const handleGetHeartbeats = safe(async () => {
  const jobs = await getCronJobs();
  const { data: agents } = await supabase
    .from("agents").select("name, heartbeat_interval, heartbeat_cron_offset").order("name");

  const agentMap = new Map(agents?.map((a) => [a.name.toLowerCase(), a]) || []);

  const heartbeats = jobs
    .filter((j) => j.name?.includes("-heartbeat"))
    .map((j) => {
      const db = agentMap.get(j.agentId);
      return {
        cronId: j.id, agentId: j.agentId, agentName: db?.name || j.agentId,
        schedule: j.schedule, intervalMinutes: db?.heartbeat_interval ? Math.round(db.heartbeat_interval / 60) : null,
        cronOffset: db?.heartbeat_cron_offset, enabled: j.enabled,
      };
    });

  return json({ success: true, heartbeats, totalAgents: agents?.length || 0 });
});

export const handleRebalanceHeartbeats = safe(async () => {
  const result = await rebalanceAllHeartbeats();
  return json(result);
});

export const handleSyncHeartbeat = safe(async (req: Request) => {
  const body = await req.json();
  if (!body.agent_name) return error("agent_name is required", 400);

  const agent = await requireAgent({ name: body.agent_name }, "heartbeat_interval, heartbeat_cron_offset");
  if (agent instanceof Response) return agent;

  const interval = body.interval_seconds || (agent as Record<string, unknown>).heartbeat_interval || 1800;
  const result = await syncAgentHeartbeat(body.agent_name, interval as number, (agent as Record<string, unknown>).heartbeat_cron_offset as number);
  return json(result);
});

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
