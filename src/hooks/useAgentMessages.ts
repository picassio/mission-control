/**
 * useAgentMessages - Internal agent coordination feed
 *
 * Shows behind-the-scenes agent communication:
 * - Daemon pings (agent_ping)
 * - @mentions between agents
 * - Heartbeat triggers
 * - Task assignments, reopens, followups
 * - Heimdall's decisions (processed_by)
 *
 * NOT task comments — those are in TaskDetail.
 */

import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { messageKeys } from "../lib/queryKeys";

const STALE_TIME = 15_000; // 15s

export interface AgentChatEntry {
  id: string;
  event_type: string;
  created_at: string;
  task_id: string | null;
  target_agent_id: string | null;
  source_agent_id: string | null;
  processed_by: string | null;
  payload: Record<string, unknown>;
  status: string;
  result: Record<string, unknown> | null;
  // Joined
  target_agent: { id: string; name: string; avatar_emoji: string } | null;
  source_agent: { id: string; name: string; avatar_emoji: string } | null;
  processed_by_agent: { id: string; name: string; avatar_emoji: string } | null;
  task: { id: string; title: string; status: string } | null;
}

interface Filters {
  agentId?: string;
  limit?: number;
}

async function fetchAgentChat(filters: Filters): Promise<AgentChatEntry[]> {
  let query = supabase
    .from("agent_events")
    .select(
      `id, event_type, created_at, task_id, target_agent_id, source_agent_id,
       processed_by, payload, status, result,
       target_agent:target_agent_id(id, name, avatar_emoji),
       source_agent:source_agent_id(id, name, avatar_emoji),
       processed_by_agent:processed_by(id, name, avatar_emoji),
       task:task_id(id, title, status)`,
    )
    .order("created_at", { ascending: false })
    .limit(filters.limit || 50);

  if (filters.agentId) {
    // Show events where the agent is source, target, OR processor
    query = query.or(
      `target_agent_id.eq.${filters.agentId},source_agent_id.eq.${filters.agentId},processed_by.eq.${filters.agentId}`,
    );
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data as unknown as AgentChatEntry[]) || [];
}

export function useAgentMessages(filters: Filters = {}) {
  return useQuery({
    queryKey: messageKeys.agentFeed(filters),
    queryFn: () => fetchAgentChat(filters),
    staleTime: STALE_TIME,
  });
}
