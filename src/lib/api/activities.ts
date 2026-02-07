/**
 * Activities API
 * Track system events and activity feed
 */

import { supabase } from '../supabase';
import type { Activity, ActivityType, Agent, Task } from '../database.types';
import type { RealtimeChannel } from '@supabase/supabase-js';

export interface ActivityWithRelations extends Activity {
  agent?: Agent | null;
  task?: Task | null;
}

export const activitiesApi = {
  /**
   * List recent activities with relations
   */
  async list(options: { limit?: number; offset?: number } = {}): Promise<ActivityWithRelations[]> {
    const { limit = 50, offset = 0 } = options;
    
    const { data, error } = await supabase
      .from('activities')
      .select(`
        *,
        agent:agents(id,name,avatar_emoji),
        task:tasks(id,title,status)
      `)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
    
    if (error) throw error;
    return data as ActivityWithRelations[];
  },

  /**
   * Get activity by ID
   */
  async get(id: string): Promise<ActivityWithRelations> {
    const { data, error } = await supabase
      .from('activities')
      .select(`
        *,
        agent:agents(id,name,avatar_emoji),
        task:tasks(id,title,status)
      `)
      .eq('id', id)
      .single();
    
    if (error) throw error;
    return data as ActivityWithRelations;
  },

  /**
   * Create activity entry
   */
  async create(activity: {
    type: ActivityType;
    message: string;
    agent_id?: string;
    user_id?: string;
    task_id?: string;
    document_id?: string;
    metadata?: Record<string, unknown>;
  }): Promise<Activity> {
    const { data, error } = await supabase
      .from('activities')
      .insert(activity as never)
      .select()
      .single();
    
    if (error) throw error;
    return data as Activity;
  },

  /**
   * Create system activity (using service role)
   */
  async createSystem(activity: {
    type: ActivityType;
    message: string;
    agent_id?: string;
    task_id?: string;
    metadata?: Record<string, unknown>;
  }): Promise<Activity> {
    const { data, error } = await supabase
      .from('activities')
      .insert(activity as never)
      .select()
      .single();
    
    if (error) throw error;
    return data as Activity;
  },

  /**
   * Get activities for a specific task
   */
  async listByTask(taskId: string, limit = 50): Promise<ActivityWithRelations[]> {
    const { data, error } = await supabase
      .from('activities')
      .select(`
        *,
        agent:agents(id,name,avatar_emoji),
        task:tasks(id,title,status)
      `)
      .eq('task_id', taskId)
      .order('created_at', { ascending: false })
      .limit(limit);
    
    if (error) throw error;
    return data as ActivityWithRelations[];
  },

  /**
   * Get activities for a specific agent
   */
  async listByAgent(agentId: string, limit = 50): Promise<ActivityWithRelations[]> {
    const { data, error } = await supabase
      .from('activities')
      .select(`
        *,
        agent:agents(id,name,avatar_emoji),
        task:tasks(id,title,status)
      `)
      .eq('agent_id', agentId)
      .order('created_at', { ascending: false })
      .limit(limit);
    
    if (error) throw error;
    return data as ActivityWithRelations[];
  },

  /**
   * Get activities by type
   */
  async listByType(activityType: ActivityType, limit = 50): Promise<ActivityWithRelations[]> {
    const { data, error } = await supabase
      .from('activities')
      .select(`
        *,
        agent:agents(id,name,avatar_emoji),
        task:tasks(id,title,status)
      `)
      .eq('type', activityType)
      .order('created_at', { ascending: false })
      .limit(limit);
    
    if (error) throw error;
    return data as ActivityWithRelations[];
  },

  /**
   * Get activity count by type (for stats)
   */
  async countByType(type: ActivityType): Promise<number> {
    const { count, error } = await supabase
      .from('activities')
      .select('*', { count: 'exact', head: true })
      .eq('type', type);
    
    if (error) throw error;
    return count || 0;
  },

  /**
   * Get recent activity count (last 24h)
   */
  async getRecentCount(): Promise<number> {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    
    const { count, error } = await supabase
      .from('activities')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', since);
    
    if (error) throw error;
    return count || 0;
  },

  /**
   * Subscribe to new activities (realtime)
   */
  subscribeToNew(callback: (activity: ActivityWithRelations) => void): RealtimeChannel {
    return supabase
      .channel('activities-new')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'activities' },
        async (payload) => {
          // Fetch full activity with relations
          const activity = await this.get(payload.new.id as string);
          callback(activity);
        }
      )
      .subscribe();
  },

  /**
   * Subscribe to task activities
   */
  subscribeToTask(taskId: string, callback: (activity: ActivityWithRelations) => void): RealtimeChannel {
    return supabase
      .channel(`activities-task-${taskId}`)
      .on(
        'postgres_changes',
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'activities',
          filter: `task_id=eq.${taskId}`
        },
        async (payload) => {
          const activity = await this.get(payload.new.id as string);
          callback(activity);
        }
      )
      .subscribe();
  },

  /**
   * Cleanup old activities (admin)
   */
  async cleanupOld(daysOld = 90): Promise<number> {
    const cutoff = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000).toISOString();
    
    const { data, error } = await supabase
      .from('activities')
      .delete()
      .lt('created_at', cutoff)
      .select('id');
    
    if (error) throw error;
    return data?.length || 0;
  }
};
