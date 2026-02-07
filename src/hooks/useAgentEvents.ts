/**
 * useAgentEvents - Fetch agent events from Supabase
 *
 * Shows the behind-the-scenes agent coordination:
 * Heimdall's decisions, pings, task reopenings, etc.
 */

import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { eventKeys } from "../lib/queryKeys";

const STALE_TIME = 30_000; // 30s - events change frequently
const PAGE_SIZE = 50;

export interface AgentEvent {
  id: string;
  event_type: string;
  task_id: string | null;
  target_agent_id: string | null;
  source_agent_id: string | null;
  payload: Record<string, unknown>;
  status: string;
  priority: number;
  result: Record<string, unknown> | null;
  processed_by: string | null;
  processed_at: string | null;
  created_at: string;
  // Joined
  target_agent?: { id: string; name: string; avatar_emoji: string } | null;
  source_agent?: { id: string; name: string; avatar_emoji: string } | null;
  processed_by_agent?: { id: string; name: string; avatar_emoji: string } | null;
  tasks?: { id: string; title: string; status: string } | null;
}

interface EventFilters {
  status?: string;
  limit?: number;
}

async function fetchEvents(filters: EventFilters): Promise<AgentEvent[]> {
  let query = supabase
    .from("agent_events")
    .select(
      `*,
      target_agent:target_agent_id(id, name, avatar_emoji),
      source_agent:source_agent_id(id, name, avatar_emoji),
      processed_by_agent:processed_by(id, name, avatar_emoji),
      tasks:task_id(id, title, status)`,
    )
    // Exclude agent_ping — those are shown in Messages tab.
    // Events tab is for orchestration decisions (Heimdall's work).
    .neq("event_type", "agent_ping")
    .order("created_at", { ascending: false })
    .limit(filters.limit || PAGE_SIZE);

  if (filters.status) {
    query = query.eq("status", filters.status);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data as unknown as AgentEvent[]) || [];
}

export function useAgentEvents(filters: EventFilters = {}) {
  return useQuery({
    queryKey: eventKeys.list(filters),
    queryFn: () => fetchEvents(filters),
    staleTime: STALE_TIME,
  });
}
