/**
 * Shared constants for task statuses, agent statuses, and colors.
 *
 * Single source of truth — eliminates 6+ duplicate status→color mappings
 * across MissionQueue, TaskDetail, TaskCard, BulkActions, AgentDetailModal, AgentsSidebar.
 */

// ── Task Status ─────────────────────────────────────────

export type TaskStatus =
  | "inbox"
  | "planning"
  | "assigned"
  | "in_progress"
  | "blocked"
  | "testing"
  | "review"
  | "done"
  | "archived";

export interface TaskStatusConfig {
  label: string;
  color: string; // hex
  bgColor: string; // rgba for backgrounds
  textClass: string; // tailwind text color
  badgeClass: string; // tailwind badge (bg + text)
  dotClass: string; // tailwind dot color
}

export const TASK_STATUS: Record<string, TaskStatusConfig> = {
  inbox: {
    label: "Inbox",
    color: "#6b7280",
    bgColor: "rgba(107, 114, 128, 0.15)",
    textClass: "text-gray-400",
    badgeClass: "bg-gray-500/10 text-gray-400",
    dotClass: "bg-gray-400",
  },
  planning: {
    label: "Planning",
    color: "#8b5cf6",
    bgColor: "rgba(139, 92, 246, 0.15)",
    textClass: "text-violet-400",
    badgeClass: "bg-violet-500/10 text-violet-400",
    dotClass: "bg-violet-400",
  },
  assigned: {
    label: "Assigned",
    color: "#f59e0b",
    bgColor: "rgba(245, 158, 11, 0.15)",
    textClass: "text-amber-400",
    badgeClass: "bg-amber-500/10 text-amber-400",
    dotClass: "bg-amber-400",
  },
  in_progress: {
    label: "In Progress",
    color: "#3b82f6",
    bgColor: "rgba(59, 130, 246, 0.15)",
    textClass: "text-blue-400",
    badgeClass: "bg-blue-500/10 text-blue-400",
    dotClass: "bg-blue-400",
  },
  blocked: {
    label: "Blocked",
    color: "#ef4444",
    bgColor: "rgba(239, 68, 68, 0.15)",
    textClass: "text-red-400",
    badgeClass: "bg-red-500/10 text-red-400",
    dotClass: "bg-red-400",
  },
  testing: {
    label: "Testing",
    color: "#06b6d4",
    bgColor: "rgba(6, 182, 212, 0.15)",
    textClass: "text-cyan-400",
    badgeClass: "bg-cyan-500/10 text-cyan-400",
    dotClass: "bg-cyan-400",
  },
  review: {
    label: "Review",
    color: "#a855f7",
    bgColor: "rgba(168, 85, 247, 0.15)",
    textClass: "text-purple-400",
    badgeClass: "bg-purple-500/10 text-purple-400",
    dotClass: "bg-purple-400",
  },
  done: {
    label: "Done",
    color: "#10b981",
    bgColor: "rgba(16, 185, 129, 0.15)",
    textClass: "text-emerald-400",
    badgeClass: "bg-emerald-500/10 text-emerald-400",
    dotClass: "bg-emerald-400",
  },
  archived: {
    label: "Archived",
    color: "#6b7280",
    bgColor: "rgba(107, 114, 128, 0.1)",
    textClass: "text-gray-500",
    badgeClass: "bg-gray-500/10 text-gray-500",
    dotClass: "bg-gray-500",
  },
};

/** Get config for a task status with fallback. */
export function getTaskStatus(status: string): TaskStatusConfig {
  return TASK_STATUS[status] || TASK_STATUS.inbox;
}

/** Kanban column order (excludes archived). */
export const KANBAN_COLUMNS: TaskStatus[] = [
  "inbox",
  "planning",
  "assigned",
  "in_progress",
  "blocked",
  "testing",
  "review",
  "done",
];

/** Status transition order for swipe gestures. */
export const STATUS_ORDER: TaskStatus[] = [
  "inbox",
  "assigned",
  "in_progress",
  "review",
  "done",
];

// ── Agent Status ────────────────────────────────────────

export interface AgentStatusConfig {
  label: string;
  color: string; // tailwind text color
  dotColor: string; // tailwind dot class
  bgColor: string; // tailwind badge bg
}

export const AGENT_STATUS: Record<string, AgentStatusConfig> = {
  active: {
    label: "Active",
    color: "text-emerald-400",
    dotColor: "bg-emerald-400",
    bgColor: "bg-emerald-500/10",
  },
  idle: {
    label: "Idle",
    color: "text-amber-400",
    dotColor: "bg-amber-400",
    bgColor: "bg-amber-500/10",
  },
  offline: {
    label: "Offline",
    color: "text-base-500",
    dotColor: "bg-base-500",
    bgColor: "bg-base-500/10",
  },
};

export function getAgentStatus(status: string): AgentStatusConfig {
  return AGENT_STATUS[status] || AGENT_STATUS.offline;
}

// ── Priority ────────────────────────────────────────────

export const PRIORITY_CONFIG: Record<
  string,
  { label: string; color: string; badgeClass: string }
> = {
  critical: {
    label: "Critical",
    color: "#ef4444",
    badgeClass: "bg-red-500/10 text-red-400",
  },
  high: {
    label: "High",
    color: "#f59e0b",
    badgeClass: "bg-amber-500/10 text-amber-400",
  },
  medium: {
    label: "Medium",
    color: "#3b82f6",
    badgeClass: "bg-blue-500/10 text-blue-400",
  },
  low: {
    label: "Low",
    color: "#6b7280",
    badgeClass: "bg-gray-500/10 text-gray-400",
  },
};
