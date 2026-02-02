/**
 * useActivities Hook
 * React hook for activity feed with realtime updates
 */

import { useSupabaseQuery } from './useSupabaseQuery';
import { activitiesApi, type ActivityWithRelations } from '../lib/api';
import type { Activity, ActivityType } from '../lib/database.types';

/**
 * Hook for recent activities feed
 */
export function useActivities(limit = 50) {
  return useSupabaseQuery({
    queryFn: () => activitiesApi.list({ limit }),
    subscribeFn: activitiesApi.subscribeToNew.bind(activitiesApi),
    onRealtimeUpdate: (current: ActivityWithRelations[], newActivity: unknown) => {
      const activity = newActivity as Activity;
      // Prepend new activity, keep limit
      return [activity as ActivityWithRelations, ...current].slice(0, limit);
    },
  });
}

/**
 * Hook for task-specific activities
 */
export function useTaskActivities(taskId: string | undefined) {
  return useSupabaseQuery({
    queryFn: () => taskId ? activitiesApi.listByTask(taskId) : Promise.resolve([]),
    subscribeFn: taskId 
      ? (callback) => activitiesApi.subscribeToTask(taskId, callback as (activity: Activity) => void)
      : undefined,
    onRealtimeUpdate: (current: ActivityWithRelations[], newActivity: unknown) => {
      const activity = newActivity as Activity;
      return [activity as ActivityWithRelations, ...current];
    },
    enabled: !!taskId,
  });
}

/**
 * Hook for agent-specific activities
 */
export function useAgentActivities(agentId: string | undefined, limit = 50) {
  return useSupabaseQuery({
    queryFn: () => agentId ? activitiesApi.listByAgent(agentId, limit) : Promise.resolve([]),
    enabled: !!agentId,
  });
}

/**
 * Hook for activities by type
 */
export function useActivitiesByType(type: ActivityType, limit = 50) {
  return useSupabaseQuery({
    queryFn: () => activitiesApi.listByType(type, limit),
  });
}

/**
 * Hook for activity counts (last 24 hours)
 */
export function useActivityCounts() {
  return useSupabaseQuery({
    queryFn: () => activitiesApi.getRecentCount(),
  });
}

/**
 * Hook for live activity feed (auto-refreshes)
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
