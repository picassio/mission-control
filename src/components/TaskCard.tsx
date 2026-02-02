/**
 * Task card component - mobile responsive.
 */

import type {
  Task,
  Agent,
  TaskStatus,
  TaskPriority,
} from "../lib/database.types";

interface TaskCardProps {
  task: Task;
  agents?: Agent[];
  onClick?: () => void;
  compact?: boolean;
}

export function TaskCard({
  task,
  agents = [],
  onClick,
  compact = false,
}: TaskCardProps) {
  const assignedAgents = agents.filter((a) =>
    task.assignee_ids?.includes(a.id),
  );
  const isOverdue =
    task.due_date &&
    new Date(task.due_date).getTime() < Date.now() &&
    task.status !== "done";

  return (
    <div
      onClick={onClick}
      data-priority={task.priority}
      className={`task-card cursor-pointer ${compact ? "p-3" : "p-3.5"} relative`}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onClick?.()}
    >
      {/* Tactical ID label */}
      <div className="absolute top-1 right-3 tactical-label text-[8px] opacity-40">
        {task.id.slice(0, 8).toUpperCase()}
      </div>

      {/* Header: Priority + Status */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <PriorityBadge priority={task.priority} />
        <StatusBadge status={task.status} />
      </div>

      {/* Title */}
      <h3
        className={`font-semibold text-[--color-text-primary] line-clamp-2 ${compact ? "text-sm" : "text-[14px]"}`}
        style={{
          fontFamily: "var(--font-body)",
          lineHeight: "1.4",
          letterSpacing: "0.02em",
        }}
      >
        {task.title}
      </h3>

      {/* Description (non-compact only) */}
      {!compact && task.description && (
        <p
          className="text-[13px] text-[--color-text-secondary] line-clamp-2 mt-1.5"
          style={{ fontFamily: "var(--font-body)", lineHeight: "1.4" }}
        >
          {task.description}
        </p>
      )}

      {/* Tactical divider */}
      <div className="h-px bg-gradient-to-r from-[--color-accent-primary] via-[--color-border] to-transparent opacity-30 mt-3 mb-2" />

      {/* Footer */}
      <div className="flex items-center justify-between gap-2">
        {/* Assignees - Tactical style */}
        <div className="flex -space-x-1">
          {assignedAgents.slice(0, 3).map((agent) => (
            <div
              key={agent.id}
              title={agent.name}
              className="w-6 h-6 flex items-center justify-center text-[10px] border border-[--color-border]"
              style={{
                backgroundColor: "var(--color-bg-muted)",
                clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
              }}
            >
              {agent.avatar_emoji}
            </div>
          ))}
          {assignedAgents.length > 3 && (
            <div
              className="w-6 h-6 bg-[--color-bg-muted] flex items-center justify-center text-[9px] border border-[--color-border] text-[--color-text-muted]"
              style={{
                fontFamily: "var(--font-mono)",
                clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
              }}
            >
              +{assignedAgents.length - 3}
            </div>
          )}
          {assignedAgents.length === 0 && (
            <span className="tactical-label text-[9px] opacity-50">
              NO ASSIGN
            </span>
          )}
        </div>

        {/* Due date / Tags */}
        <div className="flex items-center gap-2">
          {isOverdue && (
            <span
              className="alert-critical text-[9px] text-[--color-accent-danger] px-2 py-0.5"
              style={{
                fontFamily: "var(--font-mono)",
                letterSpacing: "0.1em",
                clipPath:
                  "polygon(3px 0, 100% 0, 100% calc(100% - 3px), calc(100% - 3px) 100%, 0 100%, 0 3px)",
              }}
            >
              OVERDUE
            </span>
          )}
          {task.due_date && !isOverdue && task.status !== "done" && (
            <span
              className="tactical-label text-[9px]"
              style={{ fontFamily: "var(--font-mono)" }}
            >
              T-{formatDueDate(new Date(task.due_date).getTime())}
            </span>
          )}
          {task.tags && task.tags.length > 0 && (
            <div className="hidden sm:flex gap-1">
              {task.tags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="tag-secondary"
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const styles = {
    low: "badge-priority low",
    medium: "badge-priority medium",
    high: "badge-priority high",
    urgent: "badge-priority urgent",
  };

  const icons = {
    low: "◇",
    medium: "◆",
    high: "▲",
    urgent: "⚡",
  };

  return (
    <span className={styles[priority]}>
      <span>{icons[priority]}</span>
      <span className="hidden sm:inline capitalize">{priority}</span>
    </span>
  );
}

function StatusBadge({ status }: { status: TaskStatus }) {
  const labels: Record<TaskStatus, string> = {
    inbox: "Inbox",
    assigned: "Assigned",
    in_progress: "In Progress",
    review: "Review",
    blocked: "Blocked",
    done: "Done",
  };

  return <span className={`badge-status ${status}`}>{labels[status]}</span>;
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
