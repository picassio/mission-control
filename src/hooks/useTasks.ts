/**
 * useTasks Hook
 * React hook for tasks data with realtime updates
 */

import { useCallback } from 'react';
import { useSupabaseQuery, useSupabaseMutation } from './useSupabaseQuery';
import { tasksApi, type KanbanBoard } from '../lib/api';
import type { Task, TaskStatus, TaskPriority } from '../lib/database.types';

/**
 * Hook for listing tasks with optional filters
 * Filters: status, assigneeId, priority, tags
 */
export function useTasks(filters?: {
  status?: TaskStatus;
  assigneeId?: string;
  priority?: TaskPriority;
  tags?: string[];
}) {
  // Memoize the queryFn to prevent unnecessary re-fetches
  const queryFn = useCallback(
    () => tasksApi.list(filters),
    [filters?.status, filters?.assigneeId, filters?.priority, JSON.stringify(filters?.tags)]
  );

  // Memoize the realtime update handler
  const onRealtimeUpdate = useCallback(
    (current: Task[], payload: unknown) => {
      const newTask = payload as Task;
      const idx = current.findIndex(t => t.id === newTask.id);
      
      // Check if task still matches filters (with null-safe checks)
      const matchesFilters = 
        (!filters?.status || newTask.status === filters.status) &&
        (!filters?.assigneeId || (newTask.assignee_ids?.includes(filters.assigneeId) ?? false)) &&
        (!filters?.priority || newTask.priority === filters.priority);
      
      if (!matchesFilters) {
        // Remove from list if no longer matches
        return current.filter(t => t.id !== newTask.id);
      }
      
      if (idx >= 0) {
        const updated = [...current];
        updated[idx] = newTask;
        return updated;
      }
      return [newTask, ...current];
    },
    [filters?.status, filters?.assigneeId, filters?.priority]
  );

  return useSupabaseQuery({
    queryFn,
    subscribeFn: tasksApi.subscribeToChanges,
    onRealtimeUpdate,
  });
}

/**
 * Hook for kanban board data
 */
export function useKanban() {
  return useSupabaseQuery({
    queryFn: () => tasksApi.getKanban(),
    subscribeFn: tasksApi.subscribeToChanges,
    onRealtimeUpdate: (current: KanbanBoard, payload: unknown) => {
      const newTask = payload as Task;
      const updated = { ...current };
      
      // Remove from all columns
      for (const status of Object.keys(updated) as TaskStatus[]) {
        updated[status] = updated[status].filter(t => t.id !== newTask.id);
      }
      
      // Add to correct column
      const status = newTask.status as keyof KanbanBoard;
      if (status in updated) {
        updated[status] = [newTask, ...updated[status]];
      }
      
      return updated;
    },
  });
}

/**
 * Hook for single task with realtime updates
 */
export function useTask(taskId: string | undefined) {
  return useSupabaseQuery({
    queryFn: () => taskId ? tasksApi.get(taskId) : Promise.resolve(null),
    subscribeFn: taskId 
      ? (callback) => tasksApi.subscribeToTask(taskId, callback as (task: Task) => void)
      : undefined,
    onRealtimeUpdate: (_current: Task | null, newTask: unknown) => newTask as Task,
    enabled: !!taskId,
  });
}

/**
 * Hook for task with details (subtasks, parent)
 */
export function useTaskWithDetails(taskId: string | undefined) {
  return useSupabaseQuery({
    queryFn: () => taskId ? tasksApi.getWithDetails(taskId) : Promise.resolve(null),
    enabled: !!taskId,
  });
}

/**
 * Hook for task mutations
 */
export function useTaskMutations() {
  const createTask = useSupabaseMutation({
    mutationFn: tasksApi.create,
  });

  const updateTask = useSupabaseMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Parameters<typeof tasksApi.update>[1] }) =>
      tasksApi.update(id, updates),
  });

  const updateStatus = useSupabaseMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      tasksApi.updateStatus(id, status),
  });

  const assignAgents = useSupabaseMutation({
    mutationFn: ({ id, agentIds }: { id: string; agentIds: string[] }) =>
      tasksApi.assignAgents(id, agentIds),
  });

  const deleteTask = useSupabaseMutation({
    mutationFn: (id: string) => tasksApi.delete(id),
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
    loading: createTask.loading || updateTask.loading || updateStatus.loading || 
             assignAgents.loading || deleteTask.loading,
    error: createTask.error || updateTask.error || updateStatus.error || 
           assignAgents.error || deleteTask.error,
  };
}

/**
 * Hook for task counts
 */
export function useTaskCounts() {
  return useSupabaseQuery({
    queryFn: () => tasksApi.getCounts(),
  });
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
