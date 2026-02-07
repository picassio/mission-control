/**
 * Query Key Factory
 * 
 * Centralized query key management for TanStack Query.
 * Using a factory pattern ensures consistent key naming and enables:
 * - Precise cache invalidation
 * - Shared cache between components
 * - Easy debugging with React Query DevTools
 * 
 * @example
 * ```tsx
 * // Use in useQuery
 * const { data } = useQuery({
 *   queryKey: queryKeys.tasks.kanban(),
 *   queryFn: () => tasksApi.getKanban(),
 * });
 * 
 * // Invalidate all tasks
 * queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
 * 
 * // Invalidate specific task
 * queryClient.invalidateQueries({ queryKey: queryKeys.tasks.detail(taskId) });
 * ```
 */

// ============================================================================
// Agents
// ============================================================================

export const agentKeys = {
  /** All agent-related queries */
  all: ['agents'] as const,

  /** List of agents */
  list: () => [...agentKeys.all, 'list'] as const,

  /** Single agent by ID */
  detail: (id: string) => [...agentKeys.all, 'detail', id] as const,

  /** Agents filtered by status */
  byStatus: (status: string) => [...agentKeys.all, 'status', status] as const,

  /** Agent count (for stats) */
  counts: () => [...agentKeys.all, 'counts'] as const,
};

// ============================================================================
// Tasks
// ============================================================================

export const taskKeys = {
  /** All task-related queries */
  all: ['tasks'] as const,

  /** Task list with optional filters */
  list: (filters?: Record<string, unknown>) => 
    [...taskKeys.all, 'list', filters ?? {}] as const,

  /** Kanban board data */
  kanban: () => [...taskKeys.all, 'kanban'] as const,

  /** Single task by ID */
  detail: (id: string) => [...taskKeys.all, 'detail', id] as const,

  /** Task with full details (subtasks, parent) */
  detailFull: (id: string) => [...taskKeys.all, 'detailFull', id] as const,

  /** Task counts by status */
  counts: () => [...taskKeys.all, 'counts'] as const,
};

// ============================================================================
// Activities
// ============================================================================

export const activityKeys = {
  /** All activity-related queries */
  all: ['activities'] as const,

  /** Activity list with limit */
  list: (limit?: number) => [...activityKeys.all, 'list', limit ?? 50] as const,

  /** Activities for a specific task */
  byTask: (taskId: string) => [...activityKeys.all, 'task', taskId] as const,

  /** Activities for a specific agent */
  byAgent: (agentId: string, limit?: number) => 
    [...activityKeys.all, 'agent', agentId, limit ?? 50] as const,

  /** Activities by type */
  byType: (type: string, limit?: number) => 
    [...activityKeys.all, 'type', type, limit ?? 50] as const,

  /** Activity counts (last 24 hours) */
  counts: () => [...activityKeys.all, 'counts'] as const,
};

// ============================================================================
// Messages
// ============================================================================

export const messageKeys = {
  /** All message-related queries */
  all: ['messages'] as const,

  /** Messages for a task (comments) */
  byTask: (taskId: string) => [...messageKeys.all, 'task', taskId] as const,

  /** Agent messages feed (all cross-agent chat) */
  agentFeed: (filters?: { agentId?: string; limit?: number }) =>
    [...messageKeys.all, 'agentFeed', filters ?? {}] as const,
};

// ============================================================================
// Skills
// ============================================================================

export const skillKeys = {
  /** All skill-related queries */
  all: ['skills'] as const,

  /** List of all skills */
  list: () => [...skillKeys.all, 'list'] as const,

  /** Enabled skills only */
  enabled: () => [...skillKeys.all, 'enabled'] as const,

  /** Single skill by ID */
  detail: (id: string) => [...skillKeys.all, 'detail', id] as const,
};

// ============================================================================
// Documents
// ============================================================================

export interface DocumentFilters {
  agentId?: string;
  taskId?: string;
  type?: string;
  search?: string;
}

export const documentKeys = {
  /** All document-related queries */
  all: ['documents'] as const,

  /** Document list with filters */
  list: (filters?: DocumentFilters) => 
    [...documentKeys.all, 'list', filters ?? {}] as const,

  /** Single document by ID */
  detail: (id: string) => [...documentKeys.all, 'detail', id] as const,

  /** Document content by ID */
  content: (id: string) => [...documentKeys.all, 'content', id] as const,

  /** Documents for a specific task */
  byTask: (taskId: string) => [...documentKeys.all, 'task', taskId] as const,

  /** Documents for a specific agent */
  byAgent: (agentId: string) => [...documentKeys.all, 'agent', agentId] as const,
};

// ============================================================================
// Agent Events
// ============================================================================

export const eventKeys = {
  /** All event-related queries */
  all: ['events'] as const,

  /** Event list with filters */
  list: (filters?: { status?: string; limit?: number }) =>
    [...eventKeys.all, 'list', filters ?? {}] as const,
};

// ============================================================================
// Combined export for convenience
// ============================================================================

export const queryKeys = {
  agents: agentKeys,
  tasks: taskKeys,
  activities: activityKeys,
  messages: messageKeys,
  skills: skillKeys,
  documents: documentKeys,
  events: eventKeys,
};
