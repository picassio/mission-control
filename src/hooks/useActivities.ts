/**
 * useActivities Hook
 * React hook for activity feed using TanStack Query
 * 
 * Realtime updates are handled by the central realtimeManager,
 * which invalidates queries on Supabase postgres_changes events.
 */

import { useQuery } from '@tanstack/react-query';
import { activityKeys } from '../lib/queryKeys';
import { activitiesApi } from '../lib/api';
import type { ActivityType } from '../lib/database.types';

/**
 * Hook for recent activities feed
 */
export function useActivities(limit = 50) {
  const query = useQuery({
    queryKey: activityKeys.list(limit),
    queryFn: () => activitiesApi.list({ limit }),
    // Activities are frequently updated, shorter stale time
    staleTime: 30 * 1000, // 30 seconds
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
 * Hook for task-specific activities
 */
export function useTaskActivities(taskId: string | undefined) {
  const query = useQuery({
    queryKey: activityKeys.byTask(taskId!),
    queryFn: () => activitiesApi.listByTask(taskId!),
    enabled: !!taskId,
    staleTime: 30 * 1000,
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Hook for agent-specific activities
 */
export function useAgentActivities(agentId: string | undefined, limit = 50) {
  const query = useQuery({
    queryKey: activityKeys.byAgent(agentId!, limit),
    queryFn: () => activitiesApi.listByAgent(agentId!, limit),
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
 * Hook for activities by type
 */
export function useActivitiesByType(type: ActivityType, limit = 50) {
  const query = useQuery({
    queryKey: activityKeys.byType(type, limit),
    queryFn: () => activitiesApi.listByType(type, limit),
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Hook for activity counts (last 24 hours)
 */
export function useActivityCounts() {
  const query = useQuery({
    queryKey: activityKeys.counts(),
    queryFn: () => activitiesApi.getRecentCount(),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Hook for live activity feed (formatted for display)
 */
export function useLiveFeed(limit = 20) {
  const result = useActivities(limit);
  
  // Format activities for display
  const feed = result.data?.map(activity => ({
    id: activity.id,
    type: activity.type,
    message: activity.message,
    timestamp: activity.created_at,
    actor: activity.agent 
      ? { type: 'agent' as const, name: activity.agent.name, emoji: activity.agent.avatar_emoji }
      : null,
    task: activity.task 
      ? { id: activity.task.id, title: activity.task.title }
      : null,
    metadata: activity.metadata,
  })) || [];

  return {
    ...result,
    feed,
  };
}
