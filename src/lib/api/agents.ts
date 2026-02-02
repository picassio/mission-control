/**
 * Agents API
 * CRUD operations for AI team members
 */

import { supabase, supabaseAdmin } from '../supabase';
import type { Agent, AgentStatus } from '../database.types';
import type { RealtimeChannel } from '@supabase/supabase-js';

export const agentsApi = {
  /**
   * List all agents
   */
  async list(): Promise<Agent[]> {
    const { data, error } = await supabase
      .from('agents')
      .select('*')
      .order('name');
    
    if (error) throw error;
    return data as Agent[];
  },

  /**
   * Get agent by ID
   */
  async get(id: string): Promise<Agent> {
    const { data, error } = await supabase
      .from('agents')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    return data as Agent;
  },

  /**
   * Get agent by session key (for CLI agents)
   */
  async getBySessionKey(sessionKey: string): Promise<Agent | null> {
    const { data, error } = await supabase
      .from('agents')
      .select('*')
      .eq('session_key', sessionKey)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') return null; // Not found
      throw error;
    }
    return data as Agent;
  },

  /**
   * Create new agent (admin only)
   */
  async create(agent: Partial<Agent>): Promise<Agent> {
    const { data, error } = await supabase
      .from('agents')
      .insert(agent as never)
      .select()
      .single();
    
    if (error) throw error;
    return data as Agent;
  },

  /**
   * Update agent
   */
  async update(id: string, updates: Partial<Agent>): Promise<Agent> {
    const { data, error } = await supabase
      .from('agents')
      .update(updates as never)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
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
    const { data, error } = await supabaseAdmin
      .from('agents')
      .update({ 
        last_heartbeat: new Date().toISOString(),
        status: 'active' as AgentStatus
      } as never)
      .eq('session_key', sessionKey)
      .select()
      .single();
    
    if (error) throw error;
    return data as Agent;
  },

  /**
   * Assign task to agent
   */
  async assignTask(agentId: string, taskId: string | null): Promise<Agent> {
    const status: AgentStatus = taskId ? 'active' : 'idle';
    return this.update(agentId, { 
      current_task_id: taskId,
      status 
    });
  },

  /**
   * Get agents by status
   */
  async listByStatus(status: AgentStatus): Promise<Agent[]> {
    const { data, error } = await supabase
      .from('agents')
      .select('*')
      .eq('status', status)
      .order('name');
    
    if (error) throw error;
    return data as Agent[];
  },

  /**
   * Get active agents count
   */
  async getActiveCount(): Promise<number> {
    const { count, error } = await supabase
      .from('agents')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'active');
    
    if (error) throw error;
    return count || 0;
  },

  /**
   * Subscribe to agent changes (realtime)
   */
  subscribeToChanges(callback: (agent: Agent) => void): RealtimeChannel {
    return supabase
      .channel('agents-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'agents' },
        (payload) => callback(payload.new as Agent)
      )
      .subscribe();
  },

  /**
   * Subscribe to specific agent changes
   */
  subscribeToAgent(agentId: string, callback: (agent: Agent) => void): RealtimeChannel {
    return supabase
      .channel(`agent-${agentId}`)
      .on(
        'postgres_changes',
        { 
          event: '*', 
          schema: 'public', 
          table: 'agents',
          filter: `id=eq.${agentId}`
        },
        (payload) => callback(payload.new as Agent)
      )
      .subscribe();
  }
};
