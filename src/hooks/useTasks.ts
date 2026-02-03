/**
 * useTasks Hook
 * React hook for tasks data using TanStack Query
 * 
 * Realtime updates are handled by the central realtimeManager,
 * which invalidates queries on Supabase postgres_changes events.
 */

import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { taskKeys } from '../lib/queryKeys';
import { tasksApi } from '../lib/api';
import type { Task, TaskStatus, TaskPriority } from '../lib/database.types';

/**
 * Hook for listing tasks with optional filters
 */
export function useTasks(filters?: {
  status?: TaskStatus;
  assigneeId?: string;
  priority?: TaskPriority;
  tags?: string[];
}) {
  const query = useQuery({
    queryKey: taskKeys.list(filters),
    queryFn: () => tasksApi.list(filters),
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
 * Hook for kanban board data
 * Uses shorter stale time since kanban is more dynamic
 */
export function useKanban() {
  const query = useQuery({
    queryKey: taskKeys.kanban(),
    queryFn: () => tasksApi.getKanban(),
    // Kanban is core UI, slightly shorter stale time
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
 * Hook for single task
 */
export function useTask(taskId: string | undefined) {
  const query = useQuery({
    queryKey: taskKeys.detail(taskId!),
    queryFn: () => tasksApi.get(taskId!),
    enabled: !!taskId,
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Hook for task with details (subtasks, parent)
 */
export function useTaskWithDetails(taskId: string | undefined) {
  const query = useQuery({
    queryKey: taskKeys.detailFull(taskId!),
    queryFn: () => tasksApi.getWithDetails(taskId!),
    enabled: !!taskId,
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Hook for task mutations
 */
export function useTaskMutations() {
  const queryClient = useQueryClient();

  const createTask = useMutation({
    mutationFn: tasksApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.all });
    },
  });

  const updateTask = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Parameters<typeof tasksApi.update>[1] }) =>
      tasksApi.update(id, updates),
    onSuccess: (_, { id }) => {
      // Invalidate specific task and kanban
      queryClient.invalidateQueries({ queryKey: taskKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: taskKeys.kanban() });
    },
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      tasksApi.updateStatus(id, status),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: taskKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: taskKeys.kanban() });
    },
  });

  const assignAgents = useMutation({
    mutationFn: ({ id, agentIds }: { id: string; agentIds: string[] }) =>
      tasksApi.assignAgents(id, agentIds),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: taskKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: taskKeys.kanban() });
    },
  });

  const deleteTask = useMutation({
    mutationFn: (id: string) => tasksApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.all });
    },
  });

  const archiveTask = useMutation({
    mutationFn: (id: string) => tasksApi.archive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.all });
    },
  });

  const unarchiveTask = useMutation({
    mutationFn: (id: string) => tasksApi.unarchive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.all });
    },
  });

  return {
    create: createTask.mutate,
    createAsync: createTask.mutateAsync,
    update: updateTask.mutate,
    updateAsync: updateTask.mutateAsync,
    updateStatus: updateStatus.mutate,
    updateStatusAsync: updateStatus.mutateAsync,
    assignAgents: assignAgents.mutate,
    assignAgentsAsync: assignAgents.mutateAsync,
    delete: deleteTask.mutate,
    deleteAsync: deleteTask.mutateAsync,
    archive: archiveTask.mutate,
    archiveAsync: archiveTask.mutateAsync,
    unarchive: unarchiveTask.mutate,
    unarchiveAsync: unarchiveTask.mutateAsync,
    loading: createTask.isPending || updateTask.isPending || updateStatus.isPending || 
             assignAgents.isPending || deleteTask.isPending || archiveTask.isPending || 
             unarchiveTask.isPending,
    error: createTask.error || updateTask.error || updateStatus.error || 
           assignAgents.error || deleteTask.error || archiveTask.error || 
           unarchiveTask.error,
  };
}

/**
 * Hook for task counts
 */
export function useTaskCounts() {
  const query = useQuery({
    queryKey: taskKeys.counts(),
    queryFn: () => tasksApi.getCounts(),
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
 * Hook for task selection (useful for forms)
 */
export function useTaskSelect() {
  const { data: kanban, loading } = useKanban();
  
  const getAllTasks = useCallback((): Task[] => {
    if (!kanban) return [];
    return Object.values(kanban).flat();
  }, [kanban]);

  const getTask = useCallback((id: string): Task | undefined => {
    return getAllTasks().find(t => t.id === id);
  }, [getAllTasks]);

  return {
    kanban,
    tasks: getAllTasks(),
    loading,
    getTask,
  };
}
