/**
 * Event queue system for Heimdall (orchestrator agent).
 *
 * Daemon records WHAT happened, Heimdall decides WHAT TO DO.
 * Only triggers Heimdall when there are actual pending events to process.
 */

import { HEIMDALL_DEBOUNCE } from "./config";
import { supabase } from "./db";
import { pingAgent } from "./spawner";
import { runningAgents } from "./sessions";

let heimdallDebounce: ReturnType<typeof setTimeout> | null = null;

export interface QueueEventParams {
  eventType: string;
  taskId?: string;
  targetAgentId?: string;
  sourceAgentId?: string | null;
  messageId?: string;
  payload?: Record<string, unknown>;
  priority?: number;
}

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
  triggerHeimdallDebounced();
  return data?.id || null;
}

function triggerHeimdallDebounced(): void {
  if (heimdallDebounce) clearTimeout(heimdallDebounce);
  heimdallDebounce = setTimeout(async () => {
    // Skip if Heimdall is already running
    if (runningAgents.has("heimdall")) {
      console.log("   👁️ Heimdall already running — skip trigger");
      return;
    }

    // Check actual pending count before wasting an LLM call
    const { count, error } = await supabase
      .from("agent_events")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");

    if (error) {
      console.error(`   ⚠️ Failed to check pending events: ${error.message}`);
      return;
    }

    const pending = count ?? 0;
    if (pending === 0) {
      console.log("   👁️ No pending events — skip Heimdall trigger");
      return;
    }

    console.log(`   👁️ Triggering Heimdall for ${pending} pending event(s)`);
    await pingAgent({
      agentName: "heimdall",
      message: `${pending} new event(s) pending. Run: mc events --pending\nProcess each event according to your SOUL.md instructions.`,
    });
  }, HEIMDALL_DEBOUNCE);
}
