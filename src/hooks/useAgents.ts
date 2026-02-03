/**
 * useAgents Hook
 * React hook for agents data using TanStack Query
 * 
 * Realtime updates are handled by the central realtimeManager,
 * which invalidates queries on Supabase postgres_changes events.
 */

import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { agentKeys } from '../lib/queryKeys';
import { agentsApi } from '../lib/api';
import type { AgentStatus } from '../lib/database.types';

/**
 * Hook for listing all agents
 */
export function useAgents() {
  const query = useQuery({
    queryKey: agentKeys.list(),
    queryFn: () => agentsApi.list(),
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    isStale: query.isStale,
    isFetching: query.isFetching,
  };
}

/**
 * Hook for single agent
 */
export function useAgent(agentId: string | undefined) {
  const query = useQuery({
    queryKey: agentKeys.detail(agentId!),
    queryFn: () => agentsApi.get(agentId!),
    enabled: !!agentId,
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Hook for agents filtered by status
 */
export function useAgentsByStatus(status: AgentStatus) {
  const query = useQuery({
    queryKey: agentKeys.byStatus(status),
    queryFn: () => agentsApi.listByStatus(status),
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Hook for agent mutations
 */
export function useAgentMutations() {
  const queryClient = useQueryClient();

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AgentStatus }) =>
      agentsApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: agentKeys.all });
    },
  });

  const assignTask = useMutation({
    mutationFn: ({ agentId, taskId }: { agentId: string; taskId: string | null }) =>
      agentsApi.assignTask(agentId, taskId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: agentKeys.all });
    },
  });

  const heartbeat = useMutation({
    mutationFn: (sessionKey: string) => agentsApi.heartbeat(sessionKey),
    // Don't invalidate on heartbeat - it's frequent and low impact
  });

  return {
    updateStatus: updateStatus.mutate,
    updateStatusAsync: updateStatus.mutateAsync,
    assignTask: assignTask.mutate,
    assignTaskAsync: assignTask.mutateAsync,
    heartbeat: heartbeat.mutate,
    heartbeatAsync: heartbeat.mutateAsync,
    loading: updateStatus.isPending || assignTask.isPending || heartbeat.isPending,
  };
}

/**
 * Hook for active agent count
 */
export function useActiveAgentCount() {
  const query = useQuery({
    queryKey: agentKeys.counts(),
    queryFn: () => agentsApi.getActiveCount(),
    // Agent count changes less frequently, longer stale time
    staleTime: 2 * 60 * 1000, // 2 minutes
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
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
