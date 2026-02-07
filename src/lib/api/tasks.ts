/**
 * Tasks API
 * CRUD operations for mission tasks
 */

import { supabase } from "../supabase";
import type { Task, TaskStatus, TaskPriority } from "../database.types";
import type { RealtimeChannel } from "@supabase/supabase-js";

// Lean select for list/kanban views — excludes large text fields
const TASK_LIST_SELECT =
  "id,title,status,priority,assignee_ids,creator_id,parent_task_id,due_date,tags,completed_at,created_at,updated_at,planning_complete,tester_agent_id,test_attempts,max_test_attempts,skip_testing,agent_creator_id,source,archived_at";

// Kanban board columns
export interface KanbanBoard {
  inbox: Task[];
  planning: Task[];
  assigned: Task[];
  in_progress: Task[];
  blocked: Task[];
  testing: Task[];
  review: Task[];
  done: Task[];
  archived: Task[];
}

export const tasksApi = {
  /**
   * List all tasks with optional filters
   */
  async list(filters?: {
    status?: TaskStatus;
    assigneeId?: string;
    priority?: TaskPriority;
    tags?: string[];
  }): Promise<Task[]> {
    let query = supabase.from("tasks").select(TASK_LIST_SELECT);

    if (filters?.status) {
      query = query.eq("status", filters.status);
    }
    if (filters?.assigneeId) {
      query = query.contains("assignee_ids", [filters.assigneeId]);
    }
    if (filters?.priority) {
      query = query.eq("priority", filters.priority);
    }
    if (filters?.tags?.length) {
      query = query.overlaps("tags", filters.tags);
    }

    const { data, error } = await query.order("updated_at", {
      ascending: false,
    });
    if (error) throw error;
    return data as Task[];
  },

  /**
   * Get tasks organized for kanban board
   * Ordered by updated_at DESC so recently touched tasks appear at top
   */
  async getKanban(): Promise<KanbanBoard> {
    const { data, error } = await supabase
      .from("tasks")
      .select(TASK_LIST_SELECT)
      .order("updated_at", { ascending: false });

    if (error) throw error;

    // Group by status
    const board: KanbanBoard = {
      inbox: [],
      planning: [],
      assigned: [],
      in_progress: [],
      blocked: [],
      testing: [],
      review: [],
      done: [],
      archived: [],
    };

    for (const task of data as Task[]) {
      const status = task.status as keyof KanbanBoard;
      if (status in board) {
        board[status].push(task);
      }
    }

    return board;
  },

  /**
   * Get single task by ID
   */
  async get(id: string): Promise<Task> {
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .eq("id", id)
      .single();

    if (error) throw error;
    return data as Task;
  },

  /**
   * Get task with related data (subtasks and parent)
   */
  async getWithDetails(id: string): Promise<
    Task & {
      subtasks?: Task[];
      parent?: Task | null;
    }
  > {
    // Get main task
    const { data: task, error } = await supabase
      .from("tasks")
      .select("*")
      .eq("id", id)
      .single();

    if (error) throw error;

    const typedTask = task as Task;

    // Get subtasks
    const { data: subtasks } = await supabase
      .from("tasks")
      .select("*")
      .eq("parent_task_id", id);

    // Get parent if exists
    let parent: Task | null = null;
    if (typedTask.parent_task_id) {
      const { data, error: parentError } = await supabase
        .from("tasks")
        .select("*")
        .eq("id", typedTask.parent_task_id)
        .single();

      if (!parentError) {
        parent = data as Task | null;
      }
    }

    return {
      ...typedTask,
      subtasks: (subtasks as Task[]) || [],
      parent,
    };
  },

  /**
   * Create new task
   */
  async create(task: Partial<Task>): Promise<Task> {
    const { data, error } = await supabase
      .from("tasks")
      .insert(task as never)
      .select()
      .single();

    if (error) throw error;
    return data as Task;
  },

  /**
   * Update task
   */
  async update(id: string, updates: Partial<Task>): Promise<Task> {
    // Handle completed_at timestamp
    const finalUpdates = { ...updates };
    if (updates.status === "done" && !updates.completed_at) {
      finalUpdates.completed_at = new Date().toISOString();
    } else if (updates.status && updates.status !== "done") {
      finalUpdates.completed_at = null;
    }

    const { data, error } = await supabase
      .from("tasks")
      .update(finalUpdates as never)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data as Task;
  },

  /**
   * Update task status (convenience method)
   */
  async updateStatus(id: string, status: TaskStatus): Promise<Task> {
    return this.update(id, { status });
  },

  /**
   * Assign agents to task
   */
  async assignAgents(id: string, agentIds: string[]): Promise<Task> {
    const status: TaskStatus = agentIds.length > 0 ? "assigned" : "inbox";
    return this.update(id, {
      assignee_ids: agentIds,
      status,
    });
  },

  /**
   * Add tag to task
   */
  async addTag(id: string, tag: string): Promise<Task> {
    const task = await this.get(id);
    const tags = [...new Set([...task.tags, tag])];
    return this.update(id, { tags });
  },

  /**
   * Remove tag from task
   */
  async removeTag(id: string, tag: string): Promise<Task> {
    const task = await this.get(id);
    const tags = task.tags.filter((t) => t !== tag);
    return this.update(id, { tags });
  },

  /**
   * Delete task
   */
  async delete(id: string): Promise<void> {
    const { error } = await supabase.from("tasks").delete().eq("id", id);

    if (error) throw error;
  },

  /**
   * Get task counts by status
   */
  async getCounts(): Promise<Record<TaskStatus, number>> {
    const { data, error } = await supabase.from("tasks").select("status");

    if (error) throw error;

    const counts: Record<TaskStatus, number> = {
      inbox: 0,
      planning: 0,
      assigned: 0,
      in_progress: 0,
      blocked: 0,
      testing: 0,
      review: 0,
      done: 0,
      archived: 0,
    };

    for (const task of data as { status: TaskStatus }[]) {
      counts[task.status]++;
    }

    return counts;
  },

  /**
   * Archive a single task
   */
  async archive(id: string): Promise<Task> {
    return this.update(id, { 
      status: "archived" as TaskStatus,
    });
  },

  /**
   * Auto-archive old done tasks
   * Archives tasks that have been done for more than the configured days
   */
  async autoArchive(days?: number): Promise<{ archived: number }> {
    // Get archive threshold from config if not provided
    let archiveDays = days;
    if (archiveDays === undefined) {
      const { data: config } = await supabase
        .from("config")
        .select("value")
        .eq("key", "task_archive_days")
        .single();
      const configValue = (config as { value?: unknown } | null)?.value;
      archiveDays = configValue ? Number(configValue) : 3;
    }

    // Calculate cutoff date
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - archiveDays);

    // Archive old done tasks
    const { data, error } = await supabase
      .from("tasks")
      .update({ 
        status: "archived" as TaskStatus,
        updated_at: new Date().toISOString(),
      } as never)
      .eq("status", "done")
      .lt("updated_at", cutoffDate.toISOString())
      .select();

    if (error) throw error;
    return { archived: data?.length || 0 };
  },

  /**
   * Restore archived task back to done
   */
  async unarchive(id: string): Promise<Task> {
    return this.update(id, { status: "done" as TaskStatus });
  },

  /**
   * Subscribe to all task changes
   */
  subscribeToChanges(
    callback: (task: Task, event: string) => void,
  ): RealtimeChannel {
    return supabase
      .channel("tasks-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks" },
        (payload) => callback(payload.new as Task, payload.eventType),
      )
      .subscribe();
  },

  /**
   * Subscribe to specific task changes
   */
  subscribeToTask(
    taskId: string,
    callback: (task: Task) => void,
  ): RealtimeChannel {
    return supabase
      .channel(`task-${taskId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tasks",
          filter: `id=eq.${taskId}`,
        },
        (payload) => callback(payload.new as Task),
      )
      .subscribe();
  },
};
