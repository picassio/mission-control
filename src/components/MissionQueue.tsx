import { useEffect, useState, useMemo, useCallback } from "react";
import { useKanban, useAgents, useTasks, useIsTouchDevice } from "../hooks";
import { BulkActions } from "./BulkActions";
import { SwipeableTaskCard } from "./SwipeableTaskCard";
import type { Task, Agent, TaskPriority } from "../lib/database.types";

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

  // Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "all">(
    "all",
  );
  const [assigneeFilter, setAssigneeFilter] = useState<string | "all">("all");
  const [showFilters, setShowFilters] = useState(false);

  // Selection state for bulk actions
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(
    new Set(),
  );

  // Detect touch device for swipeable cards
  const isTouchDevice = useIsTouchDevice();

  const toggleTaskSelection = useCallback(
    (taskId: string, event: React.MouseEvent) => {
      event.stopPropagation();
      setSelectedTaskIds((prev) => {
        const next = new Set(prev);
        if (next.has(taskId)) {
          next.delete(taskId);
        } else {
          next.add(taskId);
        }
        return next;
      });
    },
    [],
  );

  const clearSelection = useCallback(() => {
    setSelectedTaskIds(new Set());
  }, []);

  const handleBulkActionComplete = useCallback(() => {
    refetchKanban();
    refetchTasks();
    window.dispatchEvent(new CustomEvent("task-created"));
  }, [refetchKanban, refetchTasks]);

  // Listen for task-created events to refresh data
  useEffect(() => {
    const handleTaskCreated = () => {
      refetchKanban();
      refetchTasks();
    };
    window.addEventListener("task-created", handleTaskCreated);
    return () => window.removeEventListener("task-created", handleTaskCreated);
  }, [refetchKanban, refetchTasks]);

  // Filter kanban data
  const filteredKanban = useMemo(() => {
    if (!kanban) return null;

    const filterTask = (task: Task) => {
      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesTitle = task.title.toLowerCase().includes(query);
        const matchesDesc = task.description?.toLowerCase().includes(query);
        const matchesTags = task.tags.some((t) =>
          t.toLowerCase().includes(query),
        );
        if (!matchesTitle && !matchesDesc && !matchesTags) return false;
      }

      // Priority filter
      if (priorityFilter !== "all" && task.priority !== priorityFilter)
        return false;

      // Assignee filter
      if (
        assigneeFilter !== "all" &&
        !task.assignee_ids.includes(assigneeFilter)
      )
        return false;

      return true;
    };

    return {
      inbox: kanban.inbox.filter(filterTask),
      assigned: kanban.assigned.filter(filterTask),
      in_progress: kanban.in_progress.filter(filterTask),
      review: kanban.review.filter(filterTask),
      done: kanban.done.filter(filterTask),
      blocked: kanban.blocked.filter(filterTask),
    };
  }, [kanban, searchQuery, priorityFilter, assigneeFilter]);

  const totalTasks = tasks?.length || 0;
  const activeTasks =
    tasks?.filter((t) => t.status === "in_progress" || t.status === "assigned")
      .length || 0;

  const hasActiveFilters =
    Boolean(searchQuery) ||
    priorityFilter !== "all" ||
    assigneeFilter !== "all";

  return (
    <div className="flex-1 flex flex-col min-w-0 border-r border-[--color-border] relative z-10">
      {/* Header */}
      <QueueHeader
        totalTasks={totalTasks}
        activeTasks={activeTasks}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showFilters={showFilters}
        onToggleFilters={() => setShowFilters(!showFilters)}
        hasActiveFilters={hasActiveFilters}
      />

      {/* Filters Panel */}
      {showFilters && (
        <FiltersPanel
          priorityFilter={priorityFilter}
          onPriorityChange={setPriorityFilter}
          assigneeFilter={assigneeFilter}
          onAssigneeChange={setAssigneeFilter}
          agents={agents || []}
          onClearFilters={() => {
            setSearchQuery("");
            setPriorityFilter("all");
            setAssigneeFilter("all");
          }}
        />
      )}

      {/* Kanban Columns */}
      <div className="flex-1 overflow-x-auto p-4 bg-[--color-bg-main]">
        <div className="flex gap-5 h-full min-w-max">
          {VISIBLE_STATUSES.map((status, index) => (
            <KanbanColumn
              key={status}
              status={status}
              label={COLUMN_LABELS[status] || status.toUpperCase()}
              tasks={filteredKanban?.[status] || []}
              agents={agents || []}
              onTaskSelect={onTaskSelect}
              onStatusChange={handleBulkActionComplete}
              isLoading={kanbanLoading}
              animationDelay={index * 0.05}
              selectedTaskIds={selectedTaskIds}
              onToggleSelection={toggleTaskSelection}
              isTouchDevice={isTouchDevice}
            />
          ))}
        </div>
      </div>

      {/* Bulk Actions Bar */}
      <BulkActions
        selectedIds={Array.from(selectedTaskIds)}
        onClearSelection={clearSelection}
        onActionComplete={handleBulkActionComplete}
        agents={agents || []}
      />
    </div>
  );
}

interface QueueHeaderProps {
  totalTasks: number;
  activeTasks: number;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  showFilters: boolean;
  onToggleFilters: () => void;
  hasActiveFilters: boolean;
}

function QueueHeader({
  totalTasks,
  activeTasks,
  searchQuery,
  onSearchChange,
  showFilters,
  onToggleFilters,
  hasActiveFilters,
}: QueueHeaderProps) {
  return (
    <div className="px-4 py-3 border-b border-[--color-border] bg-[--color-bg-card]">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <h2 className="text-sm font-semibold text-[--color-text-primary]">
            Tasks
          </h2>
          <div className="flex items-center gap-3 text-xs text-[--color-text-muted]">
            <span>{activeTasks} active</span>
            <span>·</span>
            <span>{totalTasks} total</span>
          </div>
        </div>

        {/* Search */}
        <div className="flex-1 max-w-xs">
          <div className="relative">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[--color-text-muted]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="7" strokeWidth={2} />
              <path
                strokeLinecap="round"
                strokeWidth={2}
                d="M21 21l-4.35-4.35"
              />
            </svg>
            <input
              type="text"
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="input pl-10 py-2 text-sm"
              style={{ fontFamily: "var(--font-mono)" }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Filter Toggle - Tactical style */}
          <button
            onClick={onToggleFilters}
            className={`relative p-2 transition-all border ${
              showFilters || hasActiveFilters
                ? "bg-[--color-accent-primary] text-[--color-bg-main] border-[--color-accent-primary]"
                : "bg-transparent text-[--color-text-muted] hover:text-[--color-accent-primary] hover:border-[--color-accent-primary] border-[--color-border]"
            }`}
            style={{
              clipPath:
                "polygon(4px 0, 100% 0, 100% calc(100% - 4px), calc(100% - 4px) 100%, 0 100%, 0 4px)",
              boxShadow:
                showFilters || hasActiveFilters
                  ? "var(--glow-primary)"
                  : "none",
            }}
            title="Toggle filters"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
              />
            </svg>
            {hasActiveFilters && !showFilters && (
              <span
                className="absolute -top-1 -right-1 w-2 h-2 bg-[--color-accent-warning]"
                style={{
                  clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
                }}
              />
            )}
          </button>
        </div>
      </div>

      {/* Data bar */}
      <div className="data-bar mt-3" />
    </div>
  );
}

interface FiltersPanelProps {
  priorityFilter: TaskPriority | "all";
  onPriorityChange: (priority: TaskPriority | "all") => void;
  assigneeFilter: string | "all";
  onAssigneeChange: (assignee: string | "all") => void;
  agents: Agent[];
  onClearFilters: () => void;
}

function FiltersPanel({
  priorityFilter,
  onPriorityChange,
  assigneeFilter,
  onAssigneeChange,
  agents,
  onClearFilters,
}: FiltersPanelProps) {
  const priorities: (TaskPriority | "all")[] = [
    "all",
    "urgent",
    "high",
    "medium",
    "low",
  ];

  return (
    <div className="px-5 py-3 border-b border-[--color-border] bg-[--color-bg-elevated] flex items-center gap-5 flex-wrap animate-fade-in">
      {/* Priority Filter */}
      <div className="flex items-center gap-3">
        <span className="tactical-label text-[9px]">PRIORITY</span>
        <div className="flex gap-1">
          {priorities.map((p) => (
            <button
              key={p}
              onClick={() => onPriorityChange(p)}
              className={`px-2.5 py-1 text-[9px] tracking-widest transition-all ${
                priorityFilter === p
                  ? "bg-[--color-accent-primary] text-[--color-bg-main]"
                  : "bg-[--color-bg-muted] text-[--color-text-secondary] hover:text-[--color-accent-primary] hover:border-[--color-accent-primary] border border-[--color-border]"
              }`}
              style={{
                fontFamily: "var(--font-mono)",
                clipPath:
                  "polygon(3px 0, 100% 0, 100% calc(100% - 3px), calc(100% - 3px) 100%, 0 100%, 0 3px)",
                boxShadow:
                  priorityFilter === p ? "var(--glow-primary)" : "none",
              }}
            >
              {p === "all" ? "ALL" : p.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Assignee Filter */}
      <div className="flex items-center gap-3">
        <span className="tactical-label text-[9px]">OPERATIVE</span>
        <select
          value={assigneeFilter}
          onChange={(e) => onAssigneeChange(e.target.value)}
          className="px-3 py-1.5 text-[11px] tracking-wide bg-[--color-bg-muted] border border-[--color-border] focus:outline-none focus:border-[--color-accent-primary] text-[--color-text-primary]"
          style={{
            fontFamily: "var(--font-mono)",
            clipPath:
              "polygon(4px 0, 100% 0, 100% calc(100% - 4px), calc(100% - 4px) 100%, 0 100%, 0 4px)",
          }}
        >
          <option value="all">ALL OPERATIVES</option>
          {agents.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.avatar_emoji} {agent.name.toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {/* Clear Filters */}
      <button
        onClick={onClearFilters}
        className="ml-auto text-[9px] tracking-widest text-[--color-text-muted] hover:text-[--color-accent-danger] transition-colors px-3 py-1.5 border border-transparent hover:border-[--color-accent-danger]"
        style={{
          fontFamily: "var(--font-mono)",
          clipPath:
            "polygon(3px 0, 100% 0, 100% calc(100% - 3px), calc(100% - 3px) 100%, 0 100%, 0 3px)",
        }}
      >
        CLEAR
      </button>
    </div>
  );
}

interface KanbanColumnProps {
  status: string;
  label: string;
  tasks: Task[];
  agents: Agent[];
  onTaskSelect: (taskId: string) => void;
  onStatusChange?: () => void;
  isLoading?: boolean;
  animationDelay?: number;
  selectedTaskIds: Set<string>;
  onToggleSelection: (taskId: string, event: React.MouseEvent) => void;
  isTouchDevice?: boolean;
}

function KanbanColumn({
  status,
  label,
  tasks,
  agents,
  onTaskSelect,
  onStatusChange,
  isLoading,
  animationDelay = 0,
  selectedTaskIds,
  onToggleSelection,
  isTouchDevice,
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
          // Empty state with helpful message
          <EmptyColumnState status={status} />
        ) : (
          // Task cards - use swipeable on touch devices
          tasks.map((task) =>
            isTouchDevice ? (
              <SwipeableTaskCard
                key={task.id}
                task={task}
                agents={agents}
                onSelect={() => onTaskSelect(task.id)}
                onStatusChange={onStatusChange}
              />
            ) : (
              <TaskCard
                key={task.id}
                task={task}
                agents={agents}
                onClick={() => onTaskSelect(task.id)}
                isSelected={selectedTaskIds.has(task.id)}
                onToggleSelection={onToggleSelection}
              />
            ),
          )
        )}
      </div>
    </div>
  );
}

interface TaskCardProps {
  task: Task;
  agents: Agent[];
  onClick: () => void;
  isSelected?: boolean;
  onToggleSelection?: (taskId: string, event: React.MouseEvent) => void;
}

function TaskCard({
  task,
  agents,
  onClick,
  isSelected,
  onToggleSelection,
}: TaskCardProps) {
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
      className={`task-card rounded-lg p-4 cursor-pointer group w-full text-left relative ${
        isSelected
          ? "ring-2 ring-[--color-accent-primary] bg-[--color-accent-primary]/10"
          : ""
      }`}
      data-priority={task.priority}
      aria-label={`View task: ${task.title}`}
    >
      {/* Selection checkbox */}
      {onToggleSelection && (
        <button
          onClick={(e) => onToggleSelection(task.id, e)}
          className={`absolute top-2 right-2 w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
            isSelected
              ? "bg-[--color-accent-primary] border-[--color-accent-primary]"
              : "border-[--color-border] hover:border-[--color-accent-primary] opacity-0 group-hover:opacity-100"
          }`}
          aria-label={isSelected ? "Deselect task" : "Select task"}
        >
          {isSelected && (
            <svg
              className="w-3 h-3 text-[--color-bg-main]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={3}
                d="M5 13l4 4L19 7"
              />
            </svg>
          )}
        </button>
      )}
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

const EMPTY_STATE_CONFIG: Record<
  string,
  { icon: string; title: string; hint: string }
> = {
  inbox: {
    icon: "📥",
    title: "Inbox is empty",
    hint: "Create a new task to get started",
  },
  assigned: {
    icon: "👤",
    title: "No assigned tasks",
    hint: "Assign agents to tasks in the inbox",
  },
  in_progress: {
    icon: "🔄",
    title: "Nothing in progress",
    hint: "Move assigned tasks here when work begins",
  },
  review: {
    icon: "👀",
    title: "Review queue empty",
    hint: "Completed work will appear here for review",
  },
  done: {
    icon: "✅",
    title: "No completed tasks",
    hint: "Finished tasks will be archived here",
  },
  blocked: {
    icon: "🚫",
    title: "No blocked tasks",
    hint: "Tasks with blockers will appear here",
  },
};

function EmptyColumnState({ status }: { status: string }) {
  const config = EMPTY_STATE_CONFIG[status] || {
    icon: "📋",
    title: "No tasks",
    hint: "",
  };

  return (
    <div className="text-center py-8 px-4 rounded-lg border border-dashed border-[--color-border] bg-[--color-bg-card]/50">
      <div className="text-2xl mb-2">{config.icon}</div>
      <div className="text-sm font-medium text-[--color-text-secondary] mb-1">
        {config.title}
      </div>
      <div className="text-xs text-[--color-text-muted]">{config.hint}</div>
    </div>
  );
}
