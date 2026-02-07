/**
 * Agents API
 * CRUD operations for AI team members
 */

import { supabase } from "../supabase";
import type {
  Agent,
  AgentStatus,
  CreateAgentInput,
  UpdateAgentInput,
} from "../database.types";
import type { RealtimeChannel } from "@supabase/supabase-js";

// Helper to generate a random session key
function generateSessionKey(): string {
  return `agent_${Date.now()}_${Math.random().toString(ID_RADIX).substring(2, 15)}`;
}

// Default colors for new agents
const ID_RADIX = 36;
const DEFAULT_HEARTBEAT_INTERVAL = 900;

const AGENT_COLORS = [
  "#3B82F6",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#84CC16",
  "#F97316",
  "#6366F1",
];

export const agentsApi = {
  /**
   * List all agents
   */
  async list(): Promise<Agent[]> {
    const { data, error } = await supabase
      .from("agents")
      .select("*")
      .order("name");

    if (error) throw error;
    return data as Agent[];
  },

  /**
   * Get agent by ID
   */
  async get(id: string): Promise<Agent> {
    const { data, error } = await supabase
      .from("agents")
      .select("*")
      .eq("id", id)
      .single();

    if (error) throw error;
    return data as Agent;
  },

  /**
   * Get agent by session key (for CLI agents)
   */
  async getBySessionKey(sessionKey: string): Promise<Agent | null> {
    const { data, error } = await supabase
      .from("agents")
      .select("*")
      .eq("session_key", sessionKey)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null; // Not found
      throw error;
    }
    return data as Agent;
  },

  /**
   * Create new agent (admin only)
   */
  async create(input: CreateAgentInput): Promise<Agent> {
    // Get existing agents count for color assignment
    const existing = await this.list();
    const colorIndex = existing.length % AGENT_COLORS.length;

    const { data, error } = await supabase
      .from("agents")
      .insert({
        name: input.name,
        role: input.role,
        description: input.description,
        avatar_emoji: input.avatar_emoji || "🤖",
        color: input.color || AGENT_COLORS[colorIndex],
        session_key: generateSessionKey(),
        status: "idle" as AgentStatus,
        level: "specialist",
        specialties: [],
        heartbeat_cron_offset: Math.floor(Math.random() * 60),
        soul: input.soul || null,
        skills: input.skills || ["mission-control"],
        model_config: input.model_config || { primary: "kimi-coding/k2p5" },
        is_default: input.is_default || false,
        heartbeat_interval: input.heartbeat_interval || DEFAULT_HEARTBEAT_INTERVAL,
        metadata: {},
      } as never)
      .select()
      .single();

    if (error) throw error;
    return data as Agent;
  },

  /**
   * Update agent
   */
  async update(
    id: string,
    updates: Partial<Agent> | UpdateAgentInput,
  ): Promise<Agent> {
    const { data, error } = await supabase
      .from("agents")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      } as never)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data as Agent;
  },

  /**
   * Delete agent (admin only)
   */
  async delete(id: string): Promise<void> {
    const { error } = await supabase.from("agents").delete().eq("id", id);

    if (error) throw error;
  },

  /**
   * Get agent SOUL
   */
  async getSoul(id: string): Promise<string | null> {
    const { data, error } = await supabase
      .from("agents")
      .select("soul")
      .eq("id", id)
      .single();

    if (error) throw error;
    return (data as { soul: string | null })?.soul || null;
  },

  /**
   * Update agent SOUL
   */
  async updateSoul(id: string, soul: string): Promise<Agent> {
    return this.update(id, { soul });
  },

  /**
   * Get agent skills
   */
  async getSkills(id: string): Promise<string[]> {
    const { data, error } = await supabase
      .from("agents")
      .select("skills")
      .eq("id", id)
      .single();

    if (error) throw error;
    return (data as { skills: string[] })?.skills || [];
  },

  /**
   * Update agent skills and regenerate SOUL.md
   */
  async updateSkills(id: string, skills: string[]): Promise<Agent> {
    // Update in database
    const agent = await this.update(id, { skills } as Partial<Agent>);
    
    // Try to sync to OpenClaw and regenerate SOUL.md
    // This is fire-and-forget - we don't want to block the UI
    import("./agentSync").then(({ agentSyncApi }) => {
      agentSyncApi.syncAgentSkills(agent.name).catch((err) => {
        console.warn("Failed to sync agent skills to OpenClaw:", err);
      });
    }).catch(() => {
      // Module load failed, ignore
    });
    
    return agent;
  },

  /**
   * Set default agent (only one can be default)
   */
  async setDefault(id: string): Promise<Agent> {
    // First, unset all defaults
    await supabase
      .from("agents")
      .update({ is_default: false } as never)
      .neq("id", id);

    // Then set this one as default
    return this.update(id, { is_default: true } as Partial<Agent>);
  },

  /**
   * Get default agent
   */
  async getDefault(): Promise<Agent | null> {
    const { data, error } = await supabase
      .from("agents")
      .select("*")
      .eq("is_default", true)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data as Agent;
  },

  /**
   * Update agent status
   */
  async updateStatus(id: string, status: AgentStatus): Promise<Agent> {
    return this.update(id, { status });
  },

  /**
   * Record agent heartbeat (using service role for CLI agents)
   */
  async heartbeat(sessionKey: string): Promise<Agent> {
    const { data, error } = await supabase
      .from("agents")
      .update({
        last_heartbeat: new Date().toISOString(),
        status: "active" as AgentStatus,
      } as never)
      .eq("session_key", sessionKey)
      .select()
      .single();

    if (error) throw error;
    return data as Agent;
  },

  /**
   * Assign task to agent
   */
  async assignTask(agentId: string, taskId: string | null): Promise<Agent> {
    const status: AgentStatus = taskId ? "active" : "idle";
    return this.update(agentId, {
      current_task_id: taskId,
      status,
    });
  },

  /**
   * Get agents by status
   */
  async listByStatus(status: AgentStatus): Promise<Agent[]> {
    const { data, error } = await supabase
      .from("agents")
      .select("*")
      .eq("status", status)
      .order("name");

    if (error) throw error;
    return data as Agent[];
  },

  /**
   * Get active agents count
   */
  async getActiveCount(): Promise<number> {
    const { count, error } = await supabase
      .from("agents")
      .select("*", { count: "exact", head: true })
      .eq("status", "active");

    if (error) throw error;
    return count || 0;
  },

  /**
   * Subscribe to agent changes (realtime)
   */
  subscribeToChanges(callback: (agent: Agent) => void): RealtimeChannel {
    return supabase
      .channel("agents-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "agents" },
        (payload) => callback(payload.new as Agent),
      )
      .subscribe();
  },

  /**
   * Subscribe to specific agent changes
   */
  subscribeToAgent(
    agentId: string,
    callback: (agent: Agent) => void,
  ): RealtimeChannel {
    return supabase
      .channel(`agent-${agentId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "agents",
          filter: `id=eq.${agentId}`,
        },
        (payload) => callback(payload.new as Agent),
      )
      .subscribe();
  },
};
