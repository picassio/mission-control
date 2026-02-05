/**
 * Task Card Component - TimeFlow-inspired clean design
 * 
 * Features:
 * - Color bar at top based on priority
 * - Clean title with relative time
 * - Status/Priority badges
 * - Assignee avatars in footer
 * - Tags display
 * - Selection checkbox on hover
 */

import { memo } from "react";
import { Flame, Minus, Clock, GripVertical } from "lucide-react";
import { cn } from "../lib/utils";
import { formatRelativeTime } from "../lib/formatters";
import type { Task, Agent, TaskPriority, TaskStatus } from "../lib/database.types";

// ============================================
// Types
// ============================================

export interface TaskCardProps {
  task: Task;
  agents?: Agent[];
  onClick?: () => void;
  compact?: boolean;
  isSelected?: boolean;
  onToggleSelection?: (taskId: string, event: React.MouseEvent) => void;
  showDragHandle?: boolean;
  isDragging?: boolean;
}

// ============================================
// Priority Configuration
// ============================================

const priorityConfig: Record<TaskPriority, {
  label: string;
  icon: typeof Flame | typeof Minus | null;
  color: string;
  barColor: string;
}> = {
  low: {
    label: "Low priority",
    icon: null,
    color: "text-base-500",
    barColor: "#6b7280",
  },
  medium: {
    label: "Medium priority",
    icon: Minus,
    color: "text-amber-500",
    barColor: "#f59e0b",
  },
  high: {
    label: "High priority",
    icon: Flame,
    color: "text-orange-500",
    barColor: "#f97316",
  },
  urgent: {
    label: "Urgent",
    icon: Flame,
    color: "text-rose-500",
    barColor: "#ef4444",
  },
};

// ============================================
// Status Configuration
// ============================================

const statusConfig: Record<TaskStatus, {
  label: string;
  color: string;
  bgColor: string;
}> = {
  inbox: { label: "Inbox", color: "#6b7280", bgColor: "rgba(107, 114, 128, 0.15)" },
  planning: { label: "Planning", color: "#06b6d4", bgColor: "rgba(6, 182, 212, 0.15)" },
  assigned: { label: "Assigned", color: "#f59e0b", bgColor: "rgba(245, 158, 11, 0.15)" },
  in_progress: { label: "In Progress", color: "#3b82f6", bgColor: "rgba(59, 130, 246, 0.15)" },
  blocked: { label: "Blocked", color: "#ef4444", bgColor: "rgba(239, 68, 68, 0.15)" },
  testing: { label: "Testing", color: "#eab308", bgColor: "rgba(234, 179, 8, 0.15)" },
  review: { label: "Review", color: "#a855f7", bgColor: "rgba(168, 85, 247, 0.15)" },
  done: { label: "Done", color: "#10b981", bgColor: "rgba(16, 185, 129, 0.15)" },
  archived: { label: "Archived", color: "#64748b", bgColor: "rgba(100, 116, 139, 0.15)" },
};

// ============================================
// TaskCard Component
// ============================================

export const TaskCard = memo(function TaskCard({
  task,
  agents = [],
  onClick,
  compact = false,
  isSelected = false,
  onToggleSelection,
  showDragHandle = false,
  isDragging = false,
}: TaskCardProps) {
  const assignees = agents.filter((a) =>
    (task.assignee_ids || []).includes(a.id)
  );
  
  const priority = priorityConfig[task.priority] || priorityConfig.medium;
  const status = statusConfig[task.status] || statusConfig.inbox;
  const isArchived = task.status === "archived";

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick?.();
    }
  };

  return (
    <div
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={cn(
        "group relative bg-base-900 rounded-lg border overflow-hidden transition-all cursor-pointer",
        "focus:outline-none focus:ring-2 focus:ring-accent-500 focus:ring-offset-2 focus:ring-offset-base-950",
        isDragging && "opacity-60 rotate-1 scale-[1.02] shadow-xl",
        isSelected && "ring-2 ring-accent-500 ring-offset-2 ring-offset-base-950",
        isArchived 
          ? "border-base-800 opacity-60" 
          : "border-base-800 hover:border-base-600 hover:shadow-lg hover:shadow-base-950/50"
      )}
      tabIndex={0}
      role="button"
      aria-label={`${task.title}, ${status.label}, ${priority.label}`}
      aria-selected={isSelected}
    >
      {/* Priority color bar at top */}
      <div
        className="h-1 w-full"
        style={{ backgroundColor: priority.barColor }}
      />

      <div className={cn("p-3", compact ? "sm:p-3" : "sm:p-4")}>
        {/* Header: Status badge + Tags + Selection/Drag */}
        <div className="flex items-center gap-2 mb-2">
          {/* Status badge */}
          <span
            className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md"
            style={{
              backgroundColor: status.bgColor,
              color: status.color,
            }}
          >
            {status.label}
          </span>

          {/* Tags */}
          {task.tags && task.tags.length > 0 && (
            <div className="flex items-center gap-1 flex-1 min-w-0 overflow-hidden">
              {task.tags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-base-800 text-base-400 truncate max-w-[80px]"
                >
                  {tag}
                </span>
              ))}
              {task.tags.length > 2 && (
                <span className="text-[10px] text-base-500">+{task.tags.length - 2}</span>
              )}
            </div>
          )}

          {/* Selection checkbox - visible on hover */}
          {onToggleSelection && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelection(task.id, e);
              }}
              className={cn(
                "w-5 h-5 rounded border-2 flex items-center justify-center transition-all flex-shrink-0",
                isSelected
                  ? "bg-accent-500 border-accent-500"
                  : "border-base-600 opacity-0 group-hover:opacity-100 hover:border-accent-500"
              )}
              aria-label={isSelected ? "Deselect task" : "Select task"}
            >
              {isSelected && (
                <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              )}
            </button>
          )}

          {/* Drag handle - visible on hover */}
          {showDragHandle && (
            <GripVertical
              className="hidden sm:block w-4 h-4 text-base-600 cursor-grab flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
            />
          )}
        </div>

        {/* Title */}
        <h4 className={cn(
          "text-base-100 font-medium leading-snug line-clamp-2",
          compact ? "text-sm" : "text-sm sm:text-base"
        )}>
          {task.title}
        </h4>

        {/* Description preview (non-compact only) */}
        {!compact && task.description && (
          <p className="text-xs text-base-500 mt-1.5 line-clamp-2">
            {task.description.replace(/<[^>]*>/g, '').slice(0, 100)}
          </p>
        )}

        {/* Relative time */}
        <p className="text-xs text-base-500 mt-2">
          {formatRelativeTime(task.created_at)}
        </p>

        {/* Test attempts indicator (show when in testing or rework) */}
        {(task.status === 'testing' || (task.test_attempts && task.test_attempts > 0)) && (
          <div className="flex items-center gap-1.5 mt-2 text-xs">
            <span className={cn(
              "px-1.5 py-0.5 rounded",
              task.test_attempts && task.test_attempts >= (task.max_test_attempts || 3)
                ? "bg-red-500/20 text-red-400"
                : "bg-yellow-500/20 text-yellow-400"
            )}>
              {task.status === 'testing' ? '🧪 Testing' : `🔄 Rework`}
              {task.test_attempts ? ` (${task.test_attempts}/${task.max_test_attempts || 3})` : ''}
            </span>
          </div>
        )}

        {/* Footer: Priority + Assignees */}
        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-base-800/50">
          {/* Priority icon */}
          {priority.icon && (
            <div
              className={cn("flex items-center justify-center", priority.color)}
              title={priority.label}
              aria-label={priority.label}
            >
              <priority.icon className="w-4 h-4" strokeWidth={2.5} />
            </div>
          )}

          {/* Due date if exists */}
          {task.due_date && (
            <div className="flex items-center gap-1.5 text-base-400">
              <Clock className="w-3.5 h-3.5" />
              <span className="text-xs">
                {new Date(task.due_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </span>
            </div>
          )}

          <div className="flex-1" />

          {/* Assignees */}
          {assignees.length > 0 ? (
            <div className="flex items-center -space-x-1.5">
              {assignees.slice(0, 3).map((agent) => (
                <div
                  key={agent.id}
                  className="w-6 h-6 rounded-full bg-base-800 border-2 border-base-900 flex items-center justify-center text-sm"
                  title={agent.name}
                >
                  {agent.avatar_emoji}
                </div>
              ))}
              {assignees.length > 3 && (
                <div className="w-6 h-6 rounded-full bg-base-700 border-2 border-base-900 flex items-center justify-center">
                  <span className="text-[10px] font-medium text-base-400">
                    +{assignees.length - 3}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <span className="text-[10px] text-base-500 uppercase tracking-wider">
              Unassigned
            </span>
          )}
        </div>
      </div>
    </div>
  );
});

export default TaskCard;
