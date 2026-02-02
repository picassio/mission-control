import { useKanban, useAgents, useTasks } from "../hooks";
import type { Task, Agent } from "../lib/database.types";
import { SkeletonCard } from "./LoadingStates";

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
const VISIBLE_STATUSES = ["inbox", "assigned", "in_progress", "review", "done"] as const;

export function MissionQueue({ onTaskSelect }: MissionQueueProps) {
  const { data: kanban, loading: kanbanLoading } = useKanban();
  const { data: agents } = useAgents();
  const { data: tasks } = useTasks();

  const totalTasks = tasks?.length || 0;
  const activeTasks = tasks?.filter(t => 
    t.status === "in_progress" || t.status === "assigned"
  ).length || 0;

  return (
    <div className="flex-1 flex flex-col min-w-0 border-r border-[--color-border]">
      {/* Header */}
      <QueueHeader totalTasks={totalTasks} activeTasks={activeTasks} />

      {/* Kanban Columns */}
      <div className="flex-1 overflow-x-auto p-4 bg-[--color-bg-main]">
        <div className="flex gap-4 h-full min-w-max">
          {VISIBLE_STATUSES.map((status) => (
            <KanbanColumn
              key={status}
              status={status}
              label={COLUMN_LABELS[status] || status.toUpperCase()}
              tasks={kanban?.[status] || []}
              agents={agents || []}
              onTaskSelect={onTaskSelect}
              isLoading={kanbanLoading}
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
    <div className="px-6 py-4 border-b border-[--color-border] bg-[--color-bg-card]">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-wide">MISSION QUEUE</h2>
        <div className="flex items-center gap-4 text-xs text-[--color-text-secondary]">
          <span>{totalTasks} TOTAL</span>
          <span className="text-[--color-text-primary] font-medium">
            {activeTasks} ACTIVE
          </span>
        </div>
      </div>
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
}

function KanbanColumn({ status: _status, label, tasks, agents, onTaskSelect, isLoading }: KanbanColumnProps) {
  return (
    <div className="flex flex-col" style={{ width: "var(--spacing-column-width)" }}>
      {/* Column Header */}
      <div className="flex items-center gap-2 mb-3 px-1">
        <span className="text-xs font-semibold tracking-wide text-[--color-text-secondary]">
          {label}
        </span>
        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[--color-bg-muted] text-[--color-text-secondary] text-xs font-semibold">
          {tasks.length}
        </span>
      </div>

      {/* Tasks */}
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {isLoading ? (
          // Loading skeletons
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : tasks.length === 0 ? (
          // Empty state
          <div className="text-center py-8 text-xs text-[--color-text-muted]">
            No tasks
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
  const getAgentName = (agentId: string) => {
    const agent = agents.find((a) => a.id === agentId);
    return agent?.name?.toUpperCase() || "UNKNOWN";
  };

  const formatTag = (tag: string) => {
    return tag.split("-").join(" ").toUpperCase();
  };

  return (
    <div
      onClick={onClick}
      className="bg-[--color-bg-card] rounded-lg border border-[--color-border] p-4 task-card cursor-pointer"
    >
      {/* Title */}
      <h3 className="text-[13px] font-medium text-[--color-text-primary] leading-snug mb-3">
        {task.title}
      </h3>

      {/* Tags */}
      {task.tags.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          <span className="inline-flex items-center px-2 py-1 bg-[--color-tag-blue-bg] text-[--color-tag-blue-text] text-[10px] font-semibold rounded tracking-wide">
            {formatTag(task.tags[0])}
          </span>
          {task.tags.slice(1, 3).map(tag => (
            <span key={tag} className="inline-flex items-center px-2 py-1 bg-[--color-tag-gray-bg] text-[--color-tag-gray-text] text-[10px] font-medium rounded">
              {formatTag(tag)}
            </span>
          ))}
        </div>
      )}

      {/* Assignee & Status */}
      <div className="flex items-center justify-between text-xs mt-2">
        {task.assignee_ids.length > 0 ? (
          <span className="font-bold text-[--color-text-primary]">
            {getAgentName(task.assignee_ids[0])}
          </span>
        ) : (
          <span className="text-[--color-text-muted]">Unassigned</span>
        )}

        {task.status === "assigned" && (
          <span className="text-[--color-text-muted] text-[11px]">
            Pending
          </span>
        )}
      </div>
    </div>
  );
}
