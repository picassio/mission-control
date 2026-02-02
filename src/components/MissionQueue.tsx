import { useEffect } from "react";
import { useKanban, useAgents, useTasks } from "../hooks";
import type { Task, Agent } from "../lib/database.types";

interface MissionQueueProps {
  onTaskSelect: (taskId: string) => void;
}

// Column display configuration
const COLUMN_LABELS: Record<string, string> = {
  inbox: "INBOX",
  assigned: "ASSIGNED",
  in_progress: "IN PROGRESS",
  review: "REVIEW",
  done: "DONE",
  blocked: "BLOCKED",
};

// Visible statuses in order
const VISIBLE_STATUSES = [
  "inbox",
  "assigned",
  "in_progress",
  "review",
  "done",
] as const;

export function MissionQueue({ onTaskSelect }: MissionQueueProps) {
  const {
    data: kanban,
    loading: kanbanLoading,
    refetch: refetchKanban,
  } = useKanban();
  const { data: agents } = useAgents();
  const { data: tasks, refetch: refetchTasks } = useTasks();

  // Listen for task-created events to refresh data
  useEffect(() => {
    const handleTaskCreated = () => {
      refetchKanban();
      refetchTasks();
    };
    window.addEventListener("task-created", handleTaskCreated);
    return () => window.removeEventListener("task-created", handleTaskCreated);
  }, [refetchKanban, refetchTasks]);

  const totalTasks = tasks?.length || 0;
  const activeTasks =
    tasks?.filter((t) => t.status === "in_progress" || t.status === "assigned")
      .length || 0;

  return (
    <div className="flex-1 flex flex-col min-w-0 border-r border-[--color-border] relative z-10">
      {/* Header */}
      <QueueHeader totalTasks={totalTasks} activeTasks={activeTasks} />

      {/* Kanban Columns */}
      <div className="flex-1 overflow-x-auto p-4 bg-[--color-bg-main]">
        <div className="flex gap-5 h-full min-w-max">
          {VISIBLE_STATUSES.map((status, index) => (
            <KanbanColumn
              key={status}
              status={status}
              label={COLUMN_LABELS[status] || status.toUpperCase()}
              tasks={kanban?.[status] || []}
              agents={agents || []}
              onTaskSelect={onTaskSelect}
              isLoading={kanbanLoading}
              animationDelay={index * 0.05}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface QueueHeaderProps {
  totalTasks: number;
  activeTasks: number;
}

function QueueHeader({ totalTasks, activeTasks }: QueueHeaderProps) {
  return (
    <div className="px-6 py-4 border-b border-[--color-border] bg-[--color-bg-card] relative">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-[--color-accent-primary]"
          >
            <rect x="3" y="3" width="7" height="7" />
            <rect x="14" y="3" width="7" height="7" />
            <rect x="14" y="14" width="7" height="7" />
            <rect x="3" y="14" width="7" height="7" />
          </svg>
          <h2 className="tactical-label text-[--color-text-secondary]">
            MISSION QUEUE
          </h2>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="mono text-xs text-[--color-text-muted]">
              {totalTasks}
            </span>
            <span className="tactical-label">TOTAL</span>
          </div>
          <div className="flex items-center gap-2 px-2 py-1 rounded bg-[rgba(0,240,255,0.08)] border border-[rgba(0,240,255,0.15)]">
            <span className="mono text-sm font-semibold text-[--color-accent-primary]">
              {activeTasks}
            </span>
            <span className="tactical-label text-[--color-accent-primary]">
              ACTIVE
            </span>
          </div>
        </div>
      </div>
      {/* Accent line */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[--color-accent-primary] to-transparent opacity-30" />
    </div>
  );
}

interface KanbanColumnProps {
  status: string;
  label: string;
  tasks: Task[];
  agents: Agent[];
  onTaskSelect: (taskId: string) => void;
  isLoading?: boolean;
  animationDelay?: number;
}

function KanbanColumn({
  status: _status,
  label,
  tasks,
  agents,
  onTaskSelect,
  isLoading,
  animationDelay = 0,
}: KanbanColumnProps) {
  return (
    <div
      className="flex flex-col animate-fade-in opacity-0"
      style={{
        width: "var(--spacing-column-width)",
        animationDelay: `${animationDelay}s`,
        animationFillMode: "forwards",
      }}
    >
      {/* Column Header */}
      <div className="kanban-column-header">
        <span className="kanban-column-label">{label}</span>
        <span className="kanban-column-count">{tasks.length}</span>
      </div>

      {/* Tasks */}
      <div className="flex-1 space-y-3 overflow-y-auto pr-1 pb-4">
        {isLoading ? (
          // Loading skeletons
          <>
            <div className="shimmer h-24 rounded-lg" />
            <div className="shimmer h-24 rounded-lg" />
          </>
        ) : tasks.length === 0 ? (
          // Empty state
          <div className="text-center py-8 px-4 rounded-lg border border-dashed border-[--color-border] bg-[--color-bg-card]">
            <div className="text-[--color-text-muted] mono text-xs">
              NO TASKS
            </div>
          </div>
        ) : (
          // Task cards
          tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              agents={agents}
              onClick={() => onTaskSelect(task.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}

interface TaskCardProps {
  task: Task;
  agents: Agent[];
  onClick: () => void;
}

function TaskCard({ task, agents, onClick }: TaskCardProps) {
  const getAgentInfo = (agentId: string) => {
    const agent = agents.find((a) => a.id === agentId);
    return agent
      ? { name: agent.name?.toUpperCase(), emoji: agent.avatar_emoji }
      : null;
  };

  const formatTag = (tag: string) => {
    return tag.split("-").join(" ").toUpperCase();
  };

  const assignee =
    task.assignee_ids.length > 0 ? getAgentInfo(task.assignee_ids[0]) : null;

  const handleTaskClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick();
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleTaskClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className="task-card rounded-lg p-4 cursor-pointer group w-full text-left"
      data-priority={task.priority}
      aria-label={`View task: ${task.title}`}
    >
      {/* Title */}
      <h3 className="text-[13px] font-medium text-[--color-text-primary] leading-snug mb-3 group-hover:text-[--color-accent-primary] transition-colors pointer-events-none">
        {task.title}
      </h3>

      {/* Tags */}
      {task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3 pointer-events-none">
          <span className="tag tag-primary">{formatTag(task.tags[0])}</span>
          {task.tags.slice(1, 2).map((tag) => (
            <span key={tag} className="tag tag-secondary">
              {formatTag(tag)}
            </span>
          ))}
        </div>
      )}

      {/* Footer: Assignee & Status */}
      <div className="flex items-center justify-between pt-2 border-t border-[--color-border] pointer-events-none">
        {assignee ? (
          <div className="flex items-center gap-2">
            <span className="text-sm">{assignee.emoji}</span>
            <span className="mono text-[10px] font-semibold text-[--color-text-secondary] tracking-wide">
              {assignee.name}
            </span>
          </div>
        ) : (
          <span className="mono text-[10px] text-[--color-text-muted] tracking-wide">
            UNASSIGNED
          </span>
        )}

        {task.status === "assigned" && (
          <span className="badge-status assigned">PENDING</span>
        )}
        {task.status === "in_progress" && (
          <span className="badge-status in_progress">ACTIVE</span>
        )}
        {task.status === "review" && (
          <span className="badge-status review">REVIEW</span>
        )}
      </div>
    </div>
  );
}
