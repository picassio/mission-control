/**
 * useAgents Hook
 * React hook for agents data with realtime updates
 */

import { useCallback } from 'react';
import { useSupabaseQuery, useSupabaseMutation } from './useSupabaseQuery';
import { agentsApi } from '../lib/api';
import type { Agent, AgentStatus } from '../lib/database.types';

/**
 * Hook for listing all agents
 */
export function useAgents() {
  return useSupabaseQuery({
    queryFn: () => agentsApi.list(),
    subscribeFn: agentsApi.subscribeToChanges,
    onRealtimeUpdate: (current: Agent[], newAgent: unknown) => {
      const agent = newAgent as Agent;
      const idx = current.findIndex(a => a.id === agent.id);
      if (idx >= 0) {
        const updated = [...current];
        updated[idx] = agent;
        return updated;
      }
      return [agent, ...current];
    },
  });
}

/**
 * Hook for single agent with realtime updates
 */
export function useAgent(agentId: string | undefined) {
  return useSupabaseQuery({
    queryFn: () => agentId ? agentsApi.get(agentId) : Promise.resolve(null),
    subscribeFn: agentId 
      ? (callback) => agentsApi.subscribeToAgent(agentId, callback as (agent: Agent) => void)
      : undefined,
    onRealtimeUpdate: (_current: Agent | null, newAgent: unknown) => newAgent as Agent,
    enabled: !!agentId,
  });
}

/**
 * Hook for agents filtered by status
 */
export function useAgentsByStatus(status: AgentStatus) {
  return useSupabaseQuery({
    queryFn: () => agentsApi.listByStatus(status),
    subscribeFn: agentsApi.subscribeToChanges,
    onRealtimeUpdate: (current: Agent[], newAgent: unknown) => {
      const agent = newAgent as Agent;
      // If agent matches filter, update list
      if (agent.status === status) {
        const idx = current.findIndex(a => a.id === agent.id);
        if (idx >= 0) {
          const updated = [...current];
          updated[idx] = agent;
          return updated;
        }
        return [agent, ...current];
      }
      // If agent no longer matches filter, remove from list
      return current.filter(a => a.id !== agent.id);
    },
  });
}

/**
 * Hook for agent mutations
 */
export function useAgentMutations() {
  const updateStatus = useSupabaseMutation({
    mutationFn: ({ id, status }: { id: string; status: AgentStatus }) =>
      agentsApi.updateStatus(id, status),
  });

  const assignTask = useSupabaseMutation({
    mutationFn: ({ agentId, taskId }: { agentId: string; taskId: string | null }) =>
      agentsApi.assignTask(agentId, taskId),
  });

  const heartbeat = useSupabaseMutation({
    mutationFn: (sessionKey: string) => agentsApi.heartbeat(sessionKey),
  });

  return {
    updateStatus: updateStatus.mutate,
    updateStatusAsync: updateStatus.mutateAsync,
    assignTask: assignTask.mutate,
    assignTaskAsync: assignTask.mutateAsync,
    heartbeat: heartbeat.mutate,
    heartbeatAsync: heartbeat.mutateAsync,
    loading: updateStatus.loading || assignTask.loading || heartbeat.loading,
  };
}

/**
 * Hook for active agent count
 */
export function useActiveAgentCount() {
  return useSupabaseQuery({
    queryFn: () => agentsApi.getActiveCount(),
  });
}

/**
 * Convenience hook for agent selection
 */
export function useAgentSelect() {
  const { data: agents, loading } = useAgents();
  
  const getAgent = useCallback((id: string) => {
    return agents?.find(a => a.id === id);
  }, [agents]);

  const getAgentBySessionKey = useCallback((sessionKey: string) => {
    return agents?.find(a => a.session_key === sessionKey);
  }, [agents]);

  return {
    agents: agents || [],
    loading,
    getAgent,
    getAgentBySessionKey,
  };
}
