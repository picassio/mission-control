import { useEffect, useState, useMemo, useCallback } from "react";
import { useKanban, useAgents, useTasks } from "../hooks";
import { BulkActions } from "./BulkActions";

import { TaskCard } from "./TaskCard";
import { cn } from "../lib/utils";
import { formatRelativeTime } from "../lib/formatters";
import type { Task, Agent, TaskPriority } from "../lib/database.types";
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
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Search,
  Filter,
  X,
  MessageCircle,
  FlaskConical
} from "lucide-react";

// Pagination configuration
const COLUMN_PAGE_SIZE = 10; // Initial items to show
const PAGINATION_THRESHOLD = 12; // Show pagination if more than this

interface MissionQueueProps {
  onTaskSelect: (taskId: string) => void;
}

import { Archive } from "lucide-react";

// Column display configuration with Lucide icons
const COLUMN_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  inbox: { label: "Inbox", icon: <Inbox className="w-4 h-4" />, color: "gray" },
  planning: { label: "Planning", icon: <MessageCircle className="w-4 h-4" />, color: "cyan" },
  assigned: { label: "Assigned", icon: <UserCheck className="w-4 h-4" />, color: "orange" },
  in_progress: { label: "In Progress", icon: <Zap className="w-4 h-4" />, color: "blue" },
  blocked: { label: "Blocked", icon: <AlertCircle className="w-4 h-4" />, color: "red" },
  testing: { label: "Testing", icon: <FlaskConical className="w-4 h-4" />, color: "yellow" },
  review: { label: "Review", icon: <Eye className="w-4 h-4" />, color: "purple" },
  done: { label: "Done", icon: <CheckCircle2 className="w-4 h-4" />, color: "green" },
  archived: { label: "Archived", icon: <Archive className="w-4 h-4" />, color: "slate" },
};

// Visible statuses in order (archived is separate, collapsed by default)
const VISIBLE_STATUSES = [
  "inbox",
  "planning",
  "assigned",
  "in_progress",
  "blocked",
  "testing",
  "review",
  "done",
] as const;

// Priority configuration with Lucide icons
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
        const matchesTags = (task.tags || []).some((t) =>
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
        !(task.assignee_ids || []).includes(assigneeFilter)
      )
        return false;

      return true;
    };

    return {
      inbox: kanban.inbox.filter(filterTask),
      planning: kanban.planning?.filter(filterTask) || [],
      assigned: kanban.assigned.filter(filterTask),
      in_progress: kanban.in_progress.filter(filterTask),
      blocked: kanban.blocked.filter(filterTask),
      testing: kanban.testing?.filter(filterTask) || [],
      review: kanban.review.filter(filterTask),
      done: kanban.done.filter(filterTask),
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
    <div className="flex-1 flex flex-col min-w-0 border-r border-base-800 relative z-10">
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
      <div className="flex-1 overflow-x-auto p-4 bg-base-950">
        <div className="flex gap-5 h-full min-w-max">
          {VISIBLE_STATUSES.map((status, index) => (
            <KanbanColumn
              key={status}
              status={status}
              config={COLUMN_CONFIG[status]}
              tasks={filteredKanban?.[status] || []}
              agents={agents || []}
              onTaskSelect={onTaskSelect}
              isLoading={kanbanLoading}
              animationDelay={index * 0.05}
              selectedTaskIds={selectedTaskIds}
              onToggleSelection={toggleTaskSelection}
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
    <div className="px-4 py-3 border-b border-base-800 bg-base-900 flex items-center gap-4 flex-wrap animate-slide-down">
      {/* Priority Filter */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-bold text-base-500 uppercase tracking-wider">
          Priority
        </span>
        <div className="flex gap-1">
          {priorities.map((p) => (
            <button
              key={p}
              onClick={() => onPriorityChange(p)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all uppercase tracking-wider ${
                priorityFilter === p
                  ? "bg-accent-500 text-base-950 shadow-md shadow-accent-500/30"
                  : "bg-base-800 text-base-400 hover:text-base-100 hover:bg-base-700"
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
        <span className="text-[10px] font-bold text-base-500 uppercase tracking-wider">
          Assignee
        </span>
        <select
          value={assigneeFilter}
          onChange={(e) => onAssigneeChange(e.target.value)}
          className="px-3 py-1.5 text-[12px] bg-base-800 border border-base-700 rounded-lg focus:outline-none focus:border-accent-500 text-base-100"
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
        className="ml-auto text-[11px] font-bold text-base-500 hover:text-rose-400 transition-colors px-3 py-1.5 rounded-lg hover:bg-base-800"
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
  const [visibleCount, setVisibleCount] = useState(COLUMN_PAGE_SIZE);
  const config = COLUMN_CONFIG.archived;
  
  // Don't show if no archived tasks and not loading
  if (!isLoading && tasks.length === 0) {
    return null;
  }

  // Calculate fill percentage based on task count (max at 20 tasks)
  const fillPercent = Math.min(tasks.length / 20, 1) * 100;
  
  // Pagination
  const needsPagination = tasks.length > PAGINATION_THRESHOLD;
  const visibleTasks = needsPagination ? tasks.slice(0, visibleCount) : tasks;
  const hiddenCount = tasks.length - visibleCount;
  const hasMore = needsPagination && visibleCount < tasks.length;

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
            <>
              {visibleTasks.map((task, index) => (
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
              ))}
              
              {/* Load More button for archived */}
              {hasMore && (
                <button
                  onClick={() => setVisibleCount(prev => Math.min(prev + COLUMN_PAGE_SIZE, tasks.length))}
                  className={cn(
                    "w-full py-2.5 px-3 rounded-lg text-xs font-bold",
                    "flex items-center justify-center gap-2",
                    "bg-base-800/50 text-base-400 border border-dashed border-base-700",
                    "hover:bg-base-800 hover:text-base-200 hover:border-base-600",
                    "transition-all"
                  )}
                >
                  <ChevronDown className="w-4 h-4" />
                  Load more ({hiddenCount} remaining)
                </button>
              )}
            </>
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
  const assignees = (task.assignee_ids || [])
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
  isLoading?: boolean;
  animationDelay?: number;
  selectedTaskIds: Set<string>;
  onToggleSelection: (taskId: string, event: React.MouseEvent) => void;
}

function KanbanColumn({
  status,
  config,
  tasks,
  agents,
  onTaskSelect,
  isLoading,
  animationDelay = 0,
  selectedTaskIds,
  onToggleSelection,
}: KanbanColumnProps) {
  // Pagination state - how many items to show
  const [visibleCount, setVisibleCount] = useState(COLUMN_PAGE_SIZE);
  
  // Reset visible count when tasks change significantly (e.g., filter applied)
  useEffect(() => {
    setVisibleCount(COLUMN_PAGE_SIZE);
  }, [tasks.length > PAGINATION_THRESHOLD ? 'paginated' : 'all']);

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
  
  // Determine if pagination is needed
  const needsPagination = tasks.length > PAGINATION_THRESHOLD;
  const visibleTasks = needsPagination ? tasks.slice(0, visibleCount) : tasks;
  const hiddenCount = tasks.length - visibleCount;
  const hasMore = needsPagination && visibleCount < tasks.length;
  const isExpanded = visibleCount >= tasks.length;

  const handleLoadMore = () => {
    setVisibleCount(prev => Math.min(prev + COLUMN_PAGE_SIZE, tasks.length));
  };

  const handleShowLess = () => {
    setVisibleCount(COLUMN_PAGE_SIZE);
  };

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
          <>
            {/* Task cards - only show visible ones */}
            {visibleTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                agents={agents}
                onClick={() => onTaskSelect(task.id)}
                isSelected={selectedTaskIds.has(task.id)}
                onToggleSelection={onToggleSelection}
              />
            ))}
            
            {/* Load More / Show Less buttons */}
            {needsPagination && (
              <div className="pt-2 space-y-2">
                {hasMore && (
                  <button
                    onClick={handleLoadMore}
                    className={cn(
                      "w-full py-2.5 px-3 rounded-lg text-xs font-bold",
                      "flex items-center justify-center gap-2",
                      "bg-base-800/50 text-base-400 border border-dashed border-base-700",
                      "hover:bg-base-800 hover:text-base-200 hover:border-base-600",
                      "transition-all"
                    )}
                  >
                    <ChevronDown className="w-4 h-4" />
                    Load more ({hiddenCount} remaining)
                  </button>
                )}
                {isExpanded && tasks.length > COLUMN_PAGE_SIZE && (
                  <button
                    onClick={handleShowLess}
                    className={cn(
                      "w-full py-2 px-3 rounded-lg text-xs font-medium",
                      "flex items-center justify-center gap-2",
                      "text-base-500 hover:text-base-300",
                      "transition-all"
                    )}
                  >
                    <ChevronUp className="w-3 h-3" />
                    Show less
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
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
  planning: {
    icon: <MessageCircle className="w-6 h-6" />,
    title: "No Planning Tasks",
    hint: "Tasks being scoped via Q&A appear here",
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
  blocked: {
    icon: <AlertCircle className="w-6 h-6" />,
    title: "No Blocked Tasks",
    hint: "Tasks with blockers will appear here",
  },
  testing: {
    icon: <FlaskConical className="w-6 h-6" />,
    title: "No Testing Tasks",
    hint: "Completed work awaiting verification appears here",
  },
  review: {
    icon: <Eye className="w-6 h-6" />,
    title: "Review Queue Empty",
    hint: "Tested work awaiting human review appears here",
  },
  done: {
    icon: <CheckCircle2 className="w-6 h-6" />,
    title: "No Completed Tasks",
    hint: "Finished tasks will be archived here",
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
