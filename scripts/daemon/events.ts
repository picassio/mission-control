/**
 * Event queue system for Heimdall (orchestrator agent).
 *
 * Pattern: **Interval polling with batch processing**
 *
 * Why this pattern:
 * - Events arrive in bursts (3-10 per action, 55% within 5s)
 * - Each Heimdall invocation = expensive LLM call
 * - Polling collects full bursts into a single batch
 * - No race conditions, no debounce edge cases
 * - Same pattern as Jarvis heartbeat (proven in our system)
 *
 * Flow: daemon queues events → poller checks every 30s →
 *       if pending > 0 AND Heimdall not running → trigger once
 */

import { HEIMDALL_POLL_INTERVAL } from "./config";
import { supabase } from "./db";
import { pingAgent } from "./spawner";
import { runningAgents } from "./sessions";

let pollTimer: ReturnType<typeof setInterval> | null = null;

export interface QueueEventParams {
  eventType: string;
  taskId?: string;
  targetAgentId?: string;
  sourceAgentId?: string | null;
  messageId?: string;
  payload?: Record<string, unknown>;
  priority?: number;
}

/**
 * Queue an event for Heimdall to process.
 * Does NOT trigger Heimdall directly — the poller handles that.
 */
export async function queueEvent(
  params: QueueEventParams,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("agent_events")
    .insert({
      event_type: params.eventType,
      task_id: params.taskId || null,
      target_agent_id: params.targetAgentId || null,
      source_agent_id: params.sourceAgentId || null,
      message_id: params.messageId || null,
      payload: params.payload || {},
      priority: params.priority ?? 2,
    })
    .select("id")
    .single();

  if (error) {
    console.error(`   ❌ Failed to queue event: ${error.message}`);
    return null;
  }

  console.log(`   📥 Queued: ${params.eventType} (P${params.priority ?? 2})`);
  return data?.id || null;
}

// Auto-skip events whose associated task is already done/archived.
// Also auto-skip events stuck pending for over 30 minutes (stale).
const STALE_EVENT_THRESHOLD_MS = 30 * 60 * 1000; // 30 minutes

async function autoSkipStaleEvents(): Promise<number> {
  let skipped = 0;

  // 1. Fetch all pending events (with task info)
  const { data: pendingEvents, error } = await supabase
    .from("agent_events")
    .select("id, event_type, task_id, created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(100);

  if (error || !pendingEvents) return 0;

  const now = Date.now();
  const toSkip: string[] = [];

  // Collect unique task IDs to batch-check status
  const taskIds = [
    ...new Set(
      pendingEvents
        .map((e) => e.task_id)
        .filter((id): id is string => id !== null),
    ),
  ];

  // Fetch task statuses
  const taskStatuses = new Map<string, string>();
  if (taskIds.length > 0) {
    const { data: tasks } = await supabase
      .from("tasks")
      .select("id, status")
      .in("id", taskIds);
    for (const t of tasks || []) {
      taskStatuses.set(t.id, t.status);
    }
  }

  for (const event of pendingEvents) {
    // Skip events for done/archived tasks (mention on a finished task is irrelevant)
    if (event.task_id) {
      const taskStatus = taskStatuses.get(event.task_id);
      if (!taskStatus) {
        toSkip.push(event.id); // Task deleted
        continue;
      }
      if (
        (taskStatus === "done" || taskStatus === "archived") &&
        event.event_type !== "done_task_followup"
      ) {
        toSkip.push(event.id);
        continue;
      }
    }

    // Skip events stuck pending for too long (stale)
    const age = now - new Date(event.created_at).getTime();
    if (age > STALE_EVENT_THRESHOLD_MS) {
      toSkip.push(event.id);
    }
  }

  if (toSkip.length > 0) {
    const { error: updateErr } = await supabase
      .from("agent_events")
      .update({
        status: "skipped",
        processed_at: new Date().toISOString(),
        result: { action: "Auto-skipped by daemon (task done/archived or stale)" },
      })
      .in("id", toSkip);

    if (!updateErr) {
      skipped = toSkip.length;
      console.log(
        `   🧹 Auto-skipped ${skipped} stale/irrelevant pending event(s)`,
      );
    }
  }

  return skipped;
}

/**
 * Poll for pending events and trigger Heimdall if needed.
 * Called every HEIMDALL_POLL_INTERVAL (30s).
 */
async function pollPendingEvents(): Promise<void> {
  // Skip if Heimdall is already running
  if (runningAgents.has("heimdall")) {
    return; // Silent — no log spam every 30s
  }

  // First: auto-skip stale or irrelevant events to prevent infinite loops
  await autoSkipStaleEvents();

  // Check remaining pending count
  const { count, error } = await supabase
    .from("agent_events")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");

  if (error) {
    console.error(`   ⚠️ Heimdall poll failed: ${error.message}`);
    return;
  }

  const pending = count ?? 0;
  if (pending === 0) return; // Silent — nothing to do

  console.log(`   👁️ ${pending} pending event(s) — triggering Heimdall`);
  await pingAgent({
    agentName: "heimdall",
    message: `${pending} new event(s) pending. Run: mc events --pending\nProcess each event according to your SOUL.md instructions.`,
  });
}

/** Start the Heimdall event poller. */
export function startHeimdallPoller(): void {
  console.log(
    `👁️  Heimdall event poller enabled (every ${HEIMDALL_POLL_INTERVAL / 1000}s)`,
  );
  pollTimer = setInterval(pollPendingEvents, HEIMDALL_POLL_INTERVAL);

  // Also do an initial check after 5s (catch any events from before daemon start)
  const INITIAL_DELAY = 5000;
  setTimeout(pollPendingEvents, INITIAL_DELAY);
}

/** Stop the Heimdall event poller. */
export function stopHeimdallPoller(): void {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}
