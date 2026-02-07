/**
 * Database client, agent registry, and subscription management.
 */

import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_SERVICE_KEY } from "./config";

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error("❌ Missing required environment variables:");
  if (!SUPABASE_URL) console.error("   - SUPABASE_URL");
  if (!SUPABASE_SERVICE_KEY) console.error("   - SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// ── Agent Registry ──────────────────────────────────────

export interface Agent {
  id: string;
  name: string;
  status: string;
}

export const agents: Map<string, Agent> = new Map();
export const agentsByName: Map<string, string> = new Map();

export let heimdallId: string | null = null;

export async function loadAgents(): Promise<void> {
  const { data, error } = await supabase
    .from("agents")
    .select("id, name, status");

  if (error) {
    console.error("❌ Failed to load agents:", error.message);
    return;
  }

  agents.clear();
  agentsByName.clear();
  for (const agent of data || []) {
    agents.set(agent.id, agent);
    agentsByName.set(agent.name.toLowerCase(), agent.id);
  }
  console.log(`📂 Loaded ${agents.size} agents`);

  heimdallId = agentsByName.get("heimdall") || null;
  if (heimdallId) {
    console.log(`👁️ Heimdall (orchestrator) found`);
  } else {
    console.log(
      `⚠️ Heimdall not found - events will be queued but not processed`,
    );
  }

  const { count } = await supabase
    .from("subscriptions")
    .select("*", { count: "exact", head: true });
  console.log(`📬 Database has ${count || 0} active subscriptions`);
}

/** Normalize agent name or UUID → UUID */
export function resolveAgentId(agentId: string): string {
  if (agents.has(agentId)) return agentId;
  return agentsByName.get(agentId.toLowerCase()) || agentId;
}

export function getAgentName(uuid: string): string {
  return agents.get(uuid)?.name || uuid;
}

// ── Subscriptions ───────────────────────────────────────

export async function subscribeToTask(
  taskId: string,
  agentId: string,
): Promise<void> {
  const uuid = resolveAgentId(agentId);

  const { data: existing } = await supabase
    .from("subscriptions")
    .select("id")
    .eq("task_id", taskId)
    .eq("agent_id", uuid)
    .single();

  if (!existing) {
    const { error } = await supabase.from("subscriptions").insert({
      task_id: taskId,
      agent_id: uuid,
    });
    if (!error) {
      console.log(`   📬 ${getAgentName(uuid)} subscribed to task`);
    }
  }
}

export async function getTaskSubscribers(
  taskId: string,
  excludeAgentId?: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("agent_id")
    .eq("task_id", taskId);

  if (error || !data) return [];

  const excludeUuid = excludeAgentId ? resolveAgentId(excludeAgentId) : null;
  return data
    .map((s) => s.agent_id)
    .filter((uuid): uuid is string => uuid !== null && uuid !== excludeUuid);
}

export async function cleanupCompletedTaskSubscriptions(): Promise<void> {
  const { data: completedTasks } = await supabase
    .from("tasks")
    .select("id")
    .in("status", ["done", "archived"]);

  if (completedTasks && completedTasks.length > 0) {
    const taskIds = completedTasks.map((t) => t.id);
    const { count } = await supabase
      .from("subscriptions")
      .delete()
      .in("task_id", taskIds);

    if (count && count > 0) {
      console.log(`🧹 Cleaned ${count} subscription(s) for completed tasks`);
    }
  }
}

// ── Agent Status ────────────────────────────────────────

export async function setAgentActive(agentId: string): Promise<void> {
  await supabase
    .from("agents")
    .update({ last_heartbeat: new Date().toISOString(), status: "active" })
    .eq("id", agentId);
}
