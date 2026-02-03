import { useEffect, useState, useMemo, useCallback } from "react";
import { useKanban, useAgents, useTasks, useIsTouchDevice } from "../hooks";
import { BulkActions } from "./BulkActions";
import { SwipeableTaskCard } from "./SwipeableTaskCard";
import { cn } from "../lib/utils";
import { formatRelativeTime } from "../lib/formatters";
import type { Task, Agent, TaskPriority, TaskStatus } from "../lib/database.types";
import { 
  Inbox, 
  UserCheck, 
  Zap, 
  Eye, 
  CheckCircle2, 
  AlertCircle,
  AlertTriangle,
  SignalHigh,
  SignalMedium,
  SignalLow,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Search,
  Filter,
  X
} from "lucide-react";

interface MissionQueueProps {
  onTaskSelect: (taskId: string) => void;
}

import { Archive } from "lucide-react";

// Column display configuration with Lucide icons
const COLUMN_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  inbox: { label: "Inbox", icon: <Inbox className="w-4 h-4" />, color: "gray" },
  assigned: { label: "Assigned", icon: <UserCheck className="w-4 h-4" />, color: "orange" },
  in_progress: { label: "In Progress", icon: <Zap className="w-4 h-4" />, color: "blue" },
  review: { label: "Review", icon: <Eye className="w-4 h-4" />, color: "purple" },
  done: { label: "Done", icon: <CheckCircle2 className="w-4 h-4" />, color: "green" },
  blocked: { label: "Blocked", icon: <AlertCircle className="w-4 h-4" />, color: "red" },
  archived: { label: "Archived", icon: <Archive className="w-4 h-4" />, color: "slate" },
};

// Visible statuses in order (archived is separate, collapsed by default)
const VISIBLE_STATUSES = [
  "inbox",
  "assigned",
  "in_progress",
  "review",
  "done",
] as const;

// Priority configuration with Lucide icons
const PRIORITY_CONFIG: Record<TaskPriority, { 
  label: string; 
  icon: React.ReactNode; 
  color: string;
  bgColor: string;
  borderColor: string;
}> = {
  urgent: { 
    label: "Urgent", 
    icon: <AlertTriangle className="w-3 h-3" />, 
    color: "#ef4444",
    bgColor: "rgba(239, 68, 68, 0.1)",
    borderColor: "rgba(239, 68, 68, 0.3)"
  },
  high: { 
    label: "High", 
    icon: <SignalHigh className="w-3 h-3" />, 
    color: "#f59e0b",
    bgColor: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.3)"
  },
  medium: { 
    label: "Medium", 
    icon: <SignalMedium className="w-3 h-3" />, 
    color: "#6366f1",
    bgColor: "rgba(99, 102, 241, 0.1)",
    borderColor: "rgba(99, 102, 241, 0.3)"
  },
  low: { 
    label: "Low", 
    icon: <SignalLow className="w-3 h-3" />, 
    color: "#6b7280",
    bgColor: "rgba(107, 114, 128, 0.1)",
    borderColor: "rgba(107, 114, 128, 0.3)"
  },
};

// Status configuration with Lucide icons
const STATUS_CONFIG: Record<TaskStatus, {
  label: string;
  color: string;
  bgColor: string;
  icon: React.ReactNode;
}> = {
  inbox: { 
    label: "Inbox", 
    color: "#6b7280", 
    bgColor: "rgba(107, 114, 128, 0.15)",
    icon: <Inbox className="w-3 h-3" />
  },
  assigned: { 
    label: "Assigned", 
    color: "#f59e0b", 
    bgColor: "rgba(245, 158, 11, 0.15)",
    icon: <UserCheck className="w-3 h-3" />
  },
  in_progress: { 
    label: "In Progress", 
    color: "#3b82f6", 
    bgColor: "rgba(59, 130, 246, 0.15)",
    icon: <Zap className="w-3 h-3" />
  },
  review: { 
    label: "Review", 
    color: "#a855f7", 
    bgColor: "rgba(168, 85, 247, 0.15)",
    icon: <Eye className="w-3 h-3" />
  },
  done: { 
    label: "Done", 
    color: "#10b981", 
    bgColor: "rgba(16, 185, 129, 0.15)",
    icon: <CheckCircle2 className="w-3 h-3" />
  },
  blocked: { 
    label: "Blocked", 
    color: "#ef4444", 
    bgColor: "rgba(239, 68, 68, 0.15)",
    icon: <AlertCircle className="w-3 h-3" />
  },
  archived: {
    label: "Archived",
    color: "#64748b",
    bgColor: "rgba(100, 116, 139, 0.15)",
    icon: <Archive className="w-3 h-3" />
  },
};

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
      archived: kanban.archived?.filter(filterTask) || [],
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
              config={COLUMN_CONFIG[status]}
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
          
          {/* Archived Column - Collapsible */}
          <ArchivedColumn
            tasks={filteredKanban?.archived || []}
            agents={agents || []}
            onTaskSelect={onTaskSelect}
            isLoading={kanbanLoading}
          />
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
    <div className="px-4 py-3 border-b border-border bg-bg-card">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <h2 className="text-sm font-bold text-text-primary uppercase tracking-wider">
            Mission Queue
          </h2>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-accent-500 font-bold">{activeTasks} Active</span>
            <span className="text-text-muted">·</span>
            <span className="text-text-muted">{totalTasks} Total</span>
          </div>
        </div>

        {/* Search */}
        <div className="flex-1 max-w-xs">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              type="text"
              placeholder="Search missions..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="input pl-10 py-2 text-sm w-full"
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Filter Toggle */}
          <button
            onClick={onToggleFilters}
            className={cn(
              "relative flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all",
              showFilters || hasActiveFilters
                ? "bg-accent-500 text-white shadow-lg shadow-accent-500/30"
                : "bg-bg-muted text-text-secondary hover:text-text-primary hover:bg-bg-hover"
            )}
            title="Toggle filters"
          >
            <Filter className="w-4 h-4" />
            <span className="hidden sm:inline">Filters</span>
            {hasActiveFilters && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-warning-500 rounded-full border-2 border-bg-card animate-pulse" />
            )}
          </button>
        </div>
      </div>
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

  const priorityIcons: Record<string, React.ReactNode> = {
    all: <span className="w-3 h-3 rounded-full border-2 border-current" />,
    urgent: <AlertTriangle className="w-3 h-3" />,
    high: <SignalHigh className="w-3 h-3" />,
    medium: <SignalMedium className="w-3 h-3" />,
    low: <SignalLow className="w-3 h-3" />,
  };

  return (
    <div className="px-4 py-3 border-b border-[--color-border] bg-[--color-bg-elevated] flex items-center gap-4 flex-wrap animate-slide-down">
      {/* Priority Filter */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-bold text-[--color-text-muted] uppercase tracking-wider">
          Priority
        </span>
        <div className="flex gap-1">
          {priorities.map((p) => (
            <button
              key={p}
              onClick={() => onPriorityChange(p)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all uppercase tracking-wider ${
                priorityFilter === p
                  ? `bg-[--color-accent-primary] text-white shadow-md shadow-[--color-accent-primary]/30`
                  : "bg-[--color-bg-muted] text-[--color-text-secondary] hover:text-[--color-text-primary] hover:bg-[--color-bg-hover]"
              }`}
            >
              {priorityIcons[p]}
              {p === "all" ? "All" : p}
            </button>
          ))}
        </div>
      </div>

      {/* Assignee Filter */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-bold text-[--color-text-muted] uppercase tracking-wider">
          Assignee
        </span>
        <select
          value={assigneeFilter}
          onChange={(e) => onAssigneeChange(e.target.value)}
          className="px-3 py-1.5 text-[12px] bg-[--color-bg-muted] border border-[--color-border] rounded-lg focus:outline-none focus:border-[--color-accent-primary] text-[--color-text-primary]"
        >
          <option value="all">All Agents</option>
          {agents.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.avatar_emoji} {agent.name}
            </option>
          ))}
        </select>
      </div>

      {/* Clear Filters */}
      <button
        onClick={onClearFilters}
        className="ml-auto text-[11px] font-bold text-[--color-text-muted] hover:text-[--color-accent-danger] transition-colors px-3 py-1.5 rounded-lg hover:bg-[--color-bg-hover]"
      >
        Clear Filters
      </button>
    </div>
  );
}

// Archived Column - Collapsible
interface ArchivedColumnProps {
  tasks: Task[];
  agents: Agent[];
  onTaskSelect: (taskId: string) => void;
  isLoading?: boolean;
}

function ArchivedColumn({
  tasks,
  agents,
  onTaskSelect,
  isLoading,
}: ArchivedColumnProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const config = COLUMN_CONFIG.archived;
  
  // Don't show if no archived tasks and not loading
  if (!isLoading && tasks.length === 0) {
    return null;
  }

  // Calculate fill percentage based on task count (max at 20 tasks)
  const fillPercent = Math.min(tasks.length / 20, 1) * 100;

  return (
    <div
      className={cn(
        "flex flex-col animate-fade-in relative",
        !isExpanded && "rounded-xl overflow-hidden"
      )}
      style={{
        width: isExpanded ? "var(--spacing-column-width)" : "56px",
        transition: "width 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
      }}
    >
      {/* Collapsed gradient fill background */}
      {!isExpanded && (
        <div 
          className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-base-700/50 to-transparent transition-all duration-500"
          style={{ height: `${fillPercent}%` }}
        />
      )}

      {/* Column Header - Clickable to expand/collapse */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className={cn(
          "flex items-center gap-2 mb-4 w-full text-left transition-all group",
          isExpanded ? "justify-between" : "justify-center flex-col py-2"
        )}
      >
        {isExpanded ? (
          <>
            <div className="flex items-center gap-2">
              <span className="text-text-muted">{config.icon}</span>
              <span className="text-xs font-bold text-text-muted uppercase tracking-wider">
                {config.label}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2 py-1 rounded-full bg-base-700 text-text-muted">
                {tasks.length}
              </span>
              <ChevronLeft className="w-4 h-4 text-text-muted group-hover:text-text-primary transition-colors" />
            </div>
          </>
        ) : (
          <>
            <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-text-primary transition-colors" />
            <span className="text-xs font-bold px-2 py-1 rounded-full bg-base-700 text-text-muted">
              {tasks.length}
            </span>
          </>
        )}
      </button>

      {/* Expanded: Tasks list */}
      {isExpanded && (
        <div className="flex-1 space-y-3 overflow-y-auto pr-1 pb-4 animate-fade-in">
          {isLoading ? (
            <>
              <div className="shimmer h-20 rounded-xl" />
              <div className="shimmer h-20 rounded-xl" />
            </>
          ) : (
            tasks.map((task, index) => (
              <div 
                key={task.id}
                className="animate-fade-in"
                style={{ animationDelay: `${index * 0.03}s` }}
              >
                <ArchivedTaskCard
                  task={task}
                  agents={agents}
                  onClick={() => onTaskSelect(task.id)}
                />
              </div>
            ))
          )}
        </div>
      )}
      
      {/* Collapsed: Vertical label */}
      {!isExpanded && tasks.length > 0 && (
        <div className="flex-1 flex flex-col items-center justify-center text-text-muted relative z-10">
          <Archive className="w-5 h-5 mb-3 opacity-50" />
          <span 
            className="text-xs font-medium tracking-wider whitespace-nowrap"
            style={{ writingMode: "vertical-rl", textOrientation: "mixed" }}
          >
            ARCHIVED
          </span>
        </div>
      )}
    </div>
  );
}

// Simplified card for archived tasks
function ArchivedTaskCard({
  task,
  agents,
  onClick,
}: {
  task: Task;
  agents: Agent[];
  onClick: () => void;
}) {
  const assignees = task.assignee_ids
    .map((id) => agents.find((a) => a.id === id))
    .filter(Boolean);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className={cn(
        "p-3 rounded-lg border border-dashed cursor-pointer transition-all",
        "bg-bg-card border-border opacity-60",
        "hover:opacity-100 hover:border-solid hover:border-base-500"
      )}
    >
      <p className="text-sm text-text-secondary line-clamp-2 mb-2">
        {task.title}
      </p>
      <div className="flex items-center justify-between text-xs text-text-muted">
        <div className="flex items-center gap-1">
          {assignees.length > 0 ? (
            assignees.slice(0, 2).map((agent) => (
              <span key={agent?.id} title={agent?.name}>
                {agent?.avatar_emoji}
              </span>
            ))
          ) : (
            <span className="text-text-muted">—</span>
          )}
        </div>
        <span className="task-card-time">
          {task.updated_at ? formatRelativeTime(task.updated_at) : "—"}
        </span>
      </div>
    </div>
  );
}

interface KanbanColumnProps {
  status: string;
  config: { label: string; icon: React.ReactNode; color: string };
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
  config,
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
  const colorConfig: Record<string, { bg: string; text: string; border: string; glow: string }> = {
    gray: { 
      bg: "bg-base-700/50", 
      text: "text-base-300", 
      border: "border-base-600",
      glow: "rgba(107, 114, 128, 0.3)"
    },
    orange: { 
      bg: "bg-warning-500/10", 
      text: "text-warning-400", 
      border: "border-warning-500/30",
      glow: "rgba(245, 158, 11, 0.3)"
    },
    blue: { 
      bg: "bg-info-500/10", 
      text: "text-info-400", 
      border: "border-info-500/30",
      glow: "rgba(59, 130, 246, 0.3)"
    },
    purple: { 
      bg: "bg-secondary-500/10", 
      text: "text-secondary-400", 
      border: "border-secondary-500/30",
      glow: "rgba(168, 85, 247, 0.3)"
    },
    green: { 
      bg: "bg-success-500/10", 
      text: "text-success-400", 
      border: "border-success-500/30",
      glow: "rgba(16, 185, 129, 0.3)"
    },
    red: { 
      bg: "bg-error-500/10", 
      text: "text-error-400", 
      border: "border-error-500/30",
      glow: "rgba(239, 68, 68, 0.3)"
    },
  };

  const colors = colorConfig[config.color] || colorConfig.gray;

  return (
    <div
      className="flex flex-col animate-fade-in opacity-0"
      style={{
        width: "var(--spacing-column-width)",
        animationDelay: `${animationDelay}s`,
        animationFillMode: "forwards",
      }}
    >
      {/* Column Header with color accent */}
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-border relative">
        {/* Color bar at top */}
        <div 
          className="absolute top-0 left-0 right-0 h-0.5 rounded-full"
          style={{ 
            background: `linear-gradient(90deg, ${colors.glow}, transparent)`,
          }}
        />
        
        <div className="flex items-center gap-2">
          <span className={colors.text}>{config.icon}</span>
          <span className="text-xs font-bold text-text-secondary uppercase tracking-wider">
            {config.label}
          </span>
        </div>
        <span className={cn(
          "text-xs font-bold px-2.5 py-1 rounded-full",
          colors.bg, colors.text
        )}>
          {tasks.length}
        </span>
      </div>

      {/* Tasks */}
      <div className="flex-1 space-y-3 overflow-y-auto pr-1 pb-4">
        {isLoading ? (
          // Loading skeletons
          <>
            <div className="shimmer h-28 rounded-xl" />
            <div className="shimmer h-28 rounded-xl" />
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

  const assignees = task.assignee_ids
    .map((id) => getAgentInfo(id))
    .filter(Boolean) as { name: string; emoji: string }[];

  const priorityConfig = PRIORITY_CONFIG[task.priority];
  const statusConfig = STATUS_CONFIG[task.status];

  const isOverdue =
    task.due_date &&
    new Date(task.due_date).getTime() < Date.now() &&
    task.status !== "done";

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
      className={`task-card cursor-pointer group relative overflow-hidden ${
        isSelected
          ? "ring-2 ring-[--color-accent-primary] bg-[--color-accent-primary]/5"
          : ""
      }`}
      style={{
        borderLeftWidth: "3px",
        borderLeftColor: priorityConfig.color,
      }}
      aria-label={`View task: ${task.title}`}
    >
      {/* Priority glow effect on hover */}
      <div 
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
        style={{
          background: `linear-gradient(135deg, ${priorityConfig.bgColor} 0%, transparent 50%)`
        }}
      />

      {/* Selection checkbox */}
      {onToggleSelection && (
        <button
          onClick={(e) => onToggleSelection(task.id, e)}
          className={`absolute top-3 right-3 w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all z-10 ${
            isSelected
              ? "bg-[--color-accent-primary] border-[--color-accent-primary]"
              : "border-[--color-border] hover:border-[--color-accent-primary] opacity-0 group-hover:opacity-100"
          }`}
          aria-label={isSelected ? "Deselect task" : "Select task"}
        >
          {isSelected && (
            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          )}
        </button>
      )}

      {/* Header: Priority + Status */}
      <div className="flex items-center justify-between gap-2 mb-3 pr-8">
        <span 
          className="flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider"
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
      <h3 className="text-[13px] font-semibold text-[--color-text-primary] leading-snug mb-3 pr-6 group-hover:text-[--color-accent-primary] transition-colors">
        {task.title}
      </h3>

      {/* Tags */}
      {task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {task.tags.slice(0, 2).map((tag, index) => (
            <span 
              key={tag} 
              className="px-2 py-0.5 text-[10px] font-bold rounded-md uppercase tracking-wider"
              style={{
                backgroundColor: index === 0 ? "var(--color-tag-blue-bg)" : "var(--color-tag-gray-bg)",
                color: index === 0 ? "var(--color-tag-blue-text)" : "var(--color-tag-gray-text)"
              }}
            >
              {formatTag(tag)}
            </span>
          ))}
        </div>
      )}

      {/* Divider */}
      <div 
        className="h-px mb-3"
        style={{
          background: `linear-gradient(90deg, ${priorityConfig.color}30, var(--color-border) 50%, transparent)`
        }}
      />

      {/* Footer: Assignees & Status */}
      <div className="flex items-center justify-between">
        {/* Assignees */}
        <div className="flex items-center">
          {assignees.length > 0 ? (
            <div className="flex -space-x-1.5">
              {assignees.slice(0, 3).map((assignee, index) => (
                <div
                  key={index}
                  className="w-6 h-6 flex items-center justify-center text-sm rounded-full border-2 border-[--color-bg-card] bg-[--color-bg-muted] shadow-sm"
                  style={{ zIndex: 3 - index }}
                  title={assignee.name}
                >
                  {assignee.emoji}
                </div>
              ))}
              {assignees.length > 3 && (
                <div className="w-6 h-6 bg-[--color-bg-muted] border-2 border-[--color-bg-card] rounded-full flex items-center justify-center text-[9px] font-bold text-[--color-text-muted]">
                  +{assignees.length - 3}
                </div>
              )}
            </div>
          ) : (
            <span className="text-[10px] font-medium text-[--color-text-muted] uppercase tracking-wider">
              Unassigned
            </span>
          )}
        </div>

        {/* Due date / Overdue */}
        <div className="flex items-center gap-2">
          {isOverdue && (
            <span 
              className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-wider"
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
              className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-md"
              style={{
                backgroundColor: "var(--color-bg-muted)",
                color: "var(--color-text-muted)"
              }}
            >
              <Calendar className="w-3 h-3" />
              {formatDueDate(new Date(task.due_date).getTime())}
            </span>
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

const EMPTY_STATE_CONFIG: Record<
  string,
  { icon: React.ReactNode; title: string; hint: string }
> = {
  inbox: {
    icon: <Inbox className="w-6 h-6" />,
    title: "Inbox Empty",
    hint: "Create a new task to get started",
  },
  assigned: {
    icon: <UserCheck className="w-6 h-6" />,
    title: "No Assignments",
    hint: "Assign agents to tasks in the inbox",
  },
  in_progress: {
    icon: <Zap className="w-6 h-6" />,
    title: "Ready to Start",
    hint: "Move assigned tasks here when work begins",
  },
  review: {
    icon: <Eye className="w-6 h-6" />,
    title: "Review Queue Empty",
    hint: "Completed work will appear here",
  },
  done: {
    icon: <CheckCircle2 className="w-6 h-6" />,
    title: "No Completed Tasks",
    hint: "Finished tasks will be archived here",
  },
  blocked: {
    icon: <AlertCircle className="w-6 h-6" />,
    title: "No Blocked Tasks",
    hint: "Tasks with blockers will appear here",
  },
};

function EmptyColumnState({ status }: { status: string }) {
  const config = EMPTY_STATE_CONFIG[status] || {
    icon: <Inbox className="w-6 h-6" />,
    title: "No tasks",
    hint: "",
  };

  return (
    <div className="text-center py-8 px-4 rounded-xl border border-dashed border-border bg-bg-card/50 transition-colors hover:border-base-500">
      <div className="w-12 h-12 rounded-xl bg-bg-muted flex items-center justify-center mx-auto mb-3 text-text-muted">
        {config.icon}
      </div>
      <div className="text-sm font-semibold text-text-secondary mb-1">
        {config.title}
      </div>
      <div className="text-xs text-text-muted max-w-[150px] mx-auto">
        {config.hint}
      </div>
    </div>
  );
}

export default MissionQueue;
