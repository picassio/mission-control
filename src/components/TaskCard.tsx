/**
 * Task card component — Premium design with modern Lucide icons
 */

import type {
  Task,
  Agent,
  TaskStatus,
  TaskPriority,
} from "../lib/database.types";
import { 
  AlertTriangle, 
  SignalHigh, 
  SignalMedium, 
  SignalLow,
  Inbox,
  UserCheck,
  Zap,
  Eye,
  CheckCircle2,
  AlertCircle,
  Archive,
  Calendar,
  Clock
} from "lucide-react";
import { formatRelativeTime } from "../lib/formatters";
import { cn } from "../lib/utils";

interface TaskCardProps {
  task: Task;
  agents?: Agent[];
  onClick?: () => void;
  compact?: boolean;
  isSelected?: boolean;
  onToggleSelection?: (taskId: string, event: React.MouseEvent) => void;
}

// Priority configuration with Lucide icons
const PRIORITY_CONFIG: Record<TaskPriority, { 
  label: string; 
  icon: React.ReactNode; 
  color: string;
  bgColor: string;
  borderColor: string;
  glowColor: string;
}> = {
  urgent: { 
    label: "Urgent", 
    icon: <AlertTriangle className="w-3 h-3" />, 
    color: "#ef4444",
    bgColor: "rgba(239, 68, 68, 0.1)",
    borderColor: "rgba(239, 68, 68, 0.3)",
    glowColor: "rgba(239, 68, 68, 0.2)"
  },
  high: { 
    label: "High", 
    icon: <SignalHigh className="w-3 h-3" />, 
    color: "#f59e0b",
    bgColor: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.3)",
    glowColor: "rgba(245, 158, 11, 0.2)"
  },
  medium: { 
    label: "Medium", 
    icon: <SignalMedium className="w-3 h-3" />, 
    color: "#6366f1",
    bgColor: "rgba(99, 102, 241, 0.1)",
    borderColor: "rgba(99, 102, 241, 0.3)",
    glowColor: "rgba(99, 102, 241, 0.2)"
  },
  low: { 
    label: "Low", 
    icon: <SignalLow className="w-3 h-3" />, 
    color: "#6b7280",
    bgColor: "rgba(107, 114, 128, 0.1)",
    borderColor: "rgba(107, 114, 128, 0.3)",
    glowColor: "rgba(107, 114, 128, 0.2)"
  },
};

// Status configuration with Lucide icons
const STATUS_CONFIG: Record<TaskStatus, {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: React.ReactNode;
}> = {
  inbox: { 
    label: "Inbox", 
    color: "#6b7280", 
    bgColor: "rgba(107, 114, 128, 0.15)",
    borderColor: "rgba(107, 114, 128, 0.3)",
    icon: <Inbox className="w-3 h-3" />
  },
  assigned: { 
    label: "Assigned", 
    color: "#f59e0b", 
    bgColor: "rgba(245, 158, 11, 0.15)",
    borderColor: "rgba(245, 158, 11, 0.3)",
    icon: <UserCheck className="w-3 h-3" />
  },
  in_progress: { 
    label: "In Progress", 
    color: "#3b82f6", 
    bgColor: "rgba(59, 130, 246, 0.15)",
    borderColor: "rgba(59, 130, 246, 0.3)",
    icon: <Zap className="w-3 h-3" />
  },
  review: { 
    label: "Review", 
    color: "#a855f7", 
    bgColor: "rgba(168, 85, 247, 0.15)",
    borderColor: "rgba(168, 85, 247, 0.3)",
    icon: <Eye className="w-3 h-3" />
  },
  done: { 
    label: "Done", 
    color: "#10b981", 
    bgColor: "rgba(16, 185, 129, 0.15)",
    borderColor: "rgba(16, 185, 129, 0.3)",
    icon: <CheckCircle2 className="w-3 h-3" />
  },
  blocked: { 
    label: "Blocked", 
    color: "#ef4444", 
    bgColor: "rgba(239, 68, 68, 0.15)",
    borderColor: "rgba(239, 68, 68, 0.3)",
    icon: <AlertCircle className="w-3 h-3" />
  },
  archived: {
    label: "Archived",
    color: "#64748b",
    bgColor: "rgba(100, 116, 139, 0.15)",
    borderColor: "rgba(100, 116, 139, 0.3)",
    icon: <Archive className="w-3 h-3" />
  },
};

export function TaskCard({
  task,
  agents = [],
  onClick,
  compact = false,
  isSelected = false,
  onToggleSelection,
}: TaskCardProps) {
  const assignedAgents = agents.filter((a) =>
    task.assignee_ids?.includes(a.id) ?? false,
  );
  const isOverdue =
    task.due_date &&
    new Date(task.due_date).getTime() < Date.now() &&
    task.status !== "done";
  const isArchived = task.status === "archived";

  const priorityConfig = PRIORITY_CONFIG[task.priority];
  const statusConfig = STATUS_CONFIG[task.status];

  return (
    <div
      onClick={onClick}
      className={cn(
        "task-card cursor-pointer group relative overflow-hidden",
        compact ? "p-3" : "p-4",
        isArchived && "archived",
        isSelected && "ring-2 ring-accent-500 bg-accent-500/5"
      )}
      data-priority={task.priority}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onClick?.()}
    >
      {/* Selection checkbox */}
      {onToggleSelection && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelection(task.id, e);
          }}
          className={cn(
            "absolute top-3 right-3 w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all z-10",
            isSelected
              ? "bg-accent-500 border-accent-500"
              : "border-border hover:border-accent-500 opacity-0 group-hover:opacity-100"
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
      
      {/* Priority glow effect on hover */}
      <div 
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
        style={{
          background: `linear-gradient(135deg, ${priorityConfig.glowColor} 0%, transparent 50%)`
        }}
      />

      {/* Subtle top gradient line */}
      <div 
        className="absolute top-0 left-4 right-4 h-px opacity-0 group-hover:opacity-100 transition-opacity"
        style={{
          background: `linear-gradient(90deg, transparent, ${priorityConfig.color}40, transparent)`
        }}
      />

      {/* Tactical ID label */}
      <div className="absolute top-3 right-3 text-[10px] font-mono text-[--color-text-muted] opacity-40 uppercase tracking-wider">
        #{task.id.slice(0, 6).toUpperCase()}
      </div>

      {/* Header: Priority + Status */}
      <div className="flex items-center justify-between gap-2 mb-3 pr-16">
        <span 
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider"
          style={{
            backgroundColor: priorityConfig.bgColor,
            color: priorityConfig.color,
            border: `1px solid ${priorityConfig.borderColor}`
          }}
        >
          {priorityConfig.icon}
          <span className="hidden sm:inline">{priorityConfig.label}</span>
        </span>
        
        <span 
          className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider"
          style={{
            backgroundColor: statusConfig.bgColor,
            color: statusConfig.color
          }}
        >
          {statusConfig.icon}
          {statusConfig.label}
        </span>
      </div>

      {/* Title */}
      <h3
        className={`font-semibold text-[--color-text-primary] line-clamp-2 mb-2 group-hover:text-[--color-accent-primary] transition-colors ${compact ? "text-sm" : "text-[15px]"}`}
        style={{ lineHeight: "1.4" }}
      >
        {task.title}
      </h3>

      {/* Description (non-compact only) */}
      {!compact && task.description && (
        <p className="text-[13px] text-[--color-text-secondary] line-clamp-2 mb-3" style={{ lineHeight: "1.5" }}>
          {task.description}
        </p>
      )}

      {/* Divider */}
      <div 
        className="h-px mb-3"
        style={{
          background: `linear-gradient(90deg, ${priorityConfig.color}30, var(--color-border) 50%, transparent)`
        }}
      />

      {/* Footer */}
      <div className="flex items-center justify-between gap-2">
        {/* Left side: Assignees + Time */}
        <div className="flex items-center gap-3">
          {/* Assignees */}
          {assignedAgents.length > 0 ? (
            <div className="flex -space-x-2">
              {assignedAgents.slice(0, 3).map((agent, index) => (
                <div
                  key={agent.id}
                  title={agent.name}
                  className="w-7 h-7 flex items-center justify-center text-sm rounded-full border-2 border-[--color-bg-card] shadow-sm transition-transform group-hover:scale-110"
                  style={{ 
                    zIndex: 3 - index,
                    backgroundColor: "var(--color-bg-muted)"
                  }}
                >
                  {agent.avatar_emoji}
                </div>
              ))}
              {assignedAgents.length > 3 && (
                <div 
                  className="w-7 h-7 border-2 border-[--color-bg-card] rounded-full flex items-center justify-center text-[10px] font-bold text-[--color-text-muted] shadow-sm"
                  style={{ backgroundColor: "var(--color-bg-muted)" }}
                >
                  +{assignedAgents.length - 3}
                </div>
              )}
            </div>
          ) : (
            <span className="flex items-center gap-1 text-[11px] font-medium text-[--color-text-muted] uppercase tracking-wider">
              <UserCheck className="w-3 h-3" />
              Unassigned
            </span>
          )}

          {/* Relative time - always show on non-compact */}
          {!compact && task.created_at && (
            <span className="task-card-time">
              <Clock className="w-3 h-3" />
              {formatRelativeTime(task.created_at)}
            </span>
          )}
        </div>

        {/* Right side: Due date / Tags */}
        <div className="flex items-center gap-2">
          {isOverdue && (
            <span 
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider"
              style={{
                backgroundColor: "rgba(239, 68, 68, 0.15)",
                color: "#ef4444"
              }}
            >
              <AlertTriangle className="w-3 h-3" />
              Overdue
            </span>
          )}
          {task.due_date && !isOverdue && task.status !== "done" && (
            <span 
              className="flex items-center gap-1 text-[11px] font-mono px-2 py-1 rounded-md"
              style={{
                backgroundColor: "var(--color-bg-muted)",
                color: "var(--color-text-muted)"
              }}
            >
              <Calendar className="w-3 h-3" />
              {formatDueDate(new Date(task.due_date).getTime())}
            </span>
          )}
          {task.tags && task.tags.length > 0 && (
            <div className="hidden sm:flex gap-1">
              {task.tags.slice(0, 2).map((tag) => (
                <span 
                  key={tag} 
                  className="px-2 py-0.5 text-[10px] font-bold rounded-md uppercase tracking-wider"
                  style={{
                    backgroundColor: "var(--color-tag-gray-bg)",
                    color: "var(--color-tag-gray-text)"
                  }}
                >
                  {tag}
                </span>
              ))}
              {task.tags.length > 2 && (
                <span className="text-[10px] text-text-muted">
                  +{task.tags.length - 2}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function formatDueDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffDays = Math.ceil(
    (date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays > 0 && diffDays <= 7) return `${diffDays}d`;

  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default TaskCard;
