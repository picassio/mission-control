import { useEffect, useState, useMemo, useCallback } from "react";
import { useKanban, useAgents } from "../hooks";
import { useIsMobile } from "../hooks/useIsMobile";
import { BulkActions } from "./BulkActions";
import { KanbanColumn, CollapsibleColumn } from "./KanbanColumns";

import { cn } from "../lib/utils";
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
  Search,
  Filter,
  X,
  MessageCircle,
  FlaskConical,
  Archive,
} from "lucide-react";

interface MissionQueueProps {
  onTaskSelect: (taskId: string) => void;
}

// Column display configuration with Lucide icons
const COLUMN_STAGGER_DELAY = 0.05;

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

// Visible statuses in order (done and archived are collapsible)
const VISIBLE_STATUSES = [
  "inbox",
  "planning",
  "assigned",
  "in_progress",
  "blocked",
  "testing",
  "review",
] as const;

// Priority configuration with Lucide icons
export function MissionQueue({ onTaskSelect }: MissionQueueProps) {
  const isMobile = useIsMobile();
  const {
    data: kanban,
    loading: kanbanLoading,
    refetch: refetchKanban,
  } = useKanban();
  const { data: agents } = useAgents();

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
    window.dispatchEvent(new CustomEvent("task-created"));
  }, [refetchKanban]);

  // Listen for task-created events to refresh data
  useEffect(() => {
    const handleTaskCreated = () => {
      refetchKanban();
    };
    window.addEventListener("task-created", handleTaskCreated);
    return () => window.removeEventListener("task-created", handleTaskCreated);
  }, [refetchKanban]);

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

  const totalTasks = kanban
    ? Object.values(kanban).reduce((sum, arr) => sum + arr.length, 0)
    : 0;
  const activeTasks = kanban
    ? (kanban.in_progress?.length || 0) + (kanban.assigned?.length || 0)
    : 0;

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
      <div className="flex-1 overflow-x-auto p-4 bg-base-950 kanban-scroll">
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
              animationDelay={index * COLUMN_STAGGER_DELAY}
              selectedTaskIds={selectedTaskIds}
              onToggleSelection={toggleTaskSelection}
            />
          ))}
          
          {/* Done Column - Collapsible, collapsed on mobile */}
          <CollapsibleColumn
            tasks={filteredKanban?.done || []}
            agents={agents || []}
            onTaskSelect={onTaskSelect}
            isLoading={kanbanLoading}
            label="Done"
            icon={<CheckCircle2 className="w-4 h-4" />}
            color="green"
            defaultExpanded={!isMobile}
            selectedTaskIds={selectedTaskIds}
            onToggleSelection={toggleTaskSelection}
          />

          {/* Archived Column - Collapsible */}
          <CollapsibleColumn
            tasks={filteredKanban?.archived || []}
            agents={agents || []}
            onTaskSelect={onTaskSelect}
            isLoading={kanbanLoading}
            label="Archived"
            icon={<Archive className="w-4 h-4" />}
            color="slate"
            selectedTaskIds={selectedTaskIds}
            onToggleSelection={toggleTaskSelection}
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

export default MissionQueue;
