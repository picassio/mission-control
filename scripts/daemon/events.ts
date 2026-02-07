/**
 * Event queue system for Heimdall (orchestrator agent).
 *
 * Daemon records WHAT happened, Heimdall decides WHAT TO DO.
 */

import { HEIMDALL_DEBOUNCE } from "./config";
import { supabase } from "./db";
import { pingAgent } from "./spawner";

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
  heimdallDebounce = setTimeout(() => {
    pingAgent({
      agentName: "heimdall",
      message:
        "You have pending events. Run: mc events --pending\nProcess each event according to your SOUL.md instructions.",
    }).then(() => {
      console.log("   👁️ Heimdall triggered for event processing");
    });
  }, HEIMDALL_DEBOUNCE);
}
