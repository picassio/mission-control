/**
 * Kanban Column Components
 *
 * Extracted from MissionQueue.tsx to keep file under 700 lines.
 * Contains: KanbanColumn, CollapsibleColumn, EmptyColumnState
 */
import { useState, useEffect } from "react";
import { TaskCard } from "./TaskCard";
import { cn } from "../lib/utils";
import type { Task, Agent } from "../lib/database.types";
import {
  Inbox,
  UserCheck,
  Zap,
  Eye,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Archive,
  MessageCircle,
  FlaskConical,
} from "lucide-react";

// Pagination configuration
const COLUMN_PAGE_SIZE = 10;
const PAGINATION_THRESHOLD = 12;

// ============================================
// KanbanColumn
// ============================================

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

export function KanbanColumn({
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
  const [visibleCount, setVisibleCount] = useState(COLUMN_PAGE_SIZE);

  const isPaginated = tasks.length > PAGINATION_THRESHOLD;
  useEffect(() => {
    setVisibleCount(COLUMN_PAGE_SIZE);
  }, [isPaginated]);

  const colorConfig: Record<
    string,
    { bg: string; text: string; border: string; glow: string }
  > = {
    gray: {
      bg: "bg-base-700/50",
      text: "text-base-300",
      border: "border-base-600",
      glow: "rgba(107, 114, 128, 0.3)",
    },
    cyan: {
      bg: "bg-cyan-500/10",
      text: "text-cyan-400",
      border: "border-cyan-500/30",
      glow: "rgba(6, 182, 212, 0.3)",
    },
    orange: {
      bg: "bg-warning-500/10",
      text: "text-warning-400",
      border: "border-warning-500/30",
      glow: "rgba(245, 158, 11, 0.3)",
    },
    blue: {
      bg: "bg-info-500/10",
      text: "text-info-400",
      border: "border-info-500/30",
      glow: "rgba(59, 130, 246, 0.3)",
    },
    yellow: {
      bg: "bg-yellow-500/10",
      text: "text-yellow-400",
      border: "border-yellow-500/30",
      glow: "rgba(234, 179, 8, 0.3)",
    },
    purple: {
      bg: "bg-secondary-500/10",
      text: "text-secondary-400",
      border: "border-secondary-500/30",
      glow: "rgba(168, 85, 247, 0.3)",
    },
    green: {
      bg: "bg-success-500/10",
      text: "text-success-400",
      border: "border-success-500/30",
      glow: "rgba(16, 185, 129, 0.3)",
    },
    red: {
      bg: "bg-error-500/10",
      text: "text-error-400",
      border: "border-error-500/30",
      glow: "rgba(239, 68, 68, 0.3)",
    },
  };

  const colors = colorConfig[config.color] || colorConfig.gray;

  const needsPagination = tasks.length > PAGINATION_THRESHOLD;
  const visibleTasks = needsPagination
    ? tasks.slice(0, visibleCount)
    : tasks;
  const hiddenCount = tasks.length - visibleCount;
  const hasMore = needsPagination && visibleCount < tasks.length;
  const isExpanded = visibleCount >= tasks.length;

  const handleLoadMore = () => {
    setVisibleCount((prev) => Math.min(prev + COLUMN_PAGE_SIZE, tasks.length));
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
        <span
          className={cn(
            "text-xs font-bold px-2.5 py-1 rounded-full",
            colors.bg,
            colors.text,
          )}
        >
          {tasks.length}
        </span>
      </div>

      {/* Tasks */}
      <div className="flex-1 space-y-3 overflow-y-auto pr-1 pb-4">
        {isLoading ? (
          <>
            <div className="shimmer h-28 rounded-xl" />
            <div className="shimmer h-28 rounded-xl" />
          </>
        ) : tasks.length === 0 ? (
          <EmptyColumnState status={status} />
        ) : (
          <>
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
                      "transition-all",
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
                      "transition-all",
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

// ============================================
// CollapsibleColumn (Done, Archived)
// ============================================

// Static color configs for Tailwind purge safety
const COLLAPSIBLE_COLORS: Record<string, {
  bg: string; text: string; border: string; glow: string; fill: string;
}> = {
  gray: {
    bg: "bg-base-700/50",
    text: "text-base-300",
    border: "border-base-600",
    glow: "rgba(107, 114, 128, 0.3)",
    fill: "from-base-700/50",
  },
  cyan: {
    bg: "bg-cyan-500/10",
    text: "text-cyan-400",
    border: "border-cyan-500/30",
    glow: "rgba(6, 182, 212, 0.3)",
    fill: "from-cyan-900/30",
  },
  orange: {
    bg: "bg-warning-500/10",
    text: "text-warning-400",
    border: "border-warning-500/30",
    glow: "rgba(245, 158, 11, 0.3)",
    fill: "from-amber-900/30",
  },
  blue: {
    bg: "bg-info-500/10",
    text: "text-info-400",
    border: "border-info-500/30",
    glow: "rgba(59, 130, 246, 0.3)",
    fill: "from-blue-900/30",
  },
  yellow: {
    bg: "bg-yellow-500/10",
    text: "text-yellow-400",
    border: "border-yellow-500/30",
    glow: "rgba(234, 179, 8, 0.3)",
    fill: "from-yellow-900/30",
  },
  purple: {
    bg: "bg-secondary-500/10",
    text: "text-secondary-400",
    border: "border-secondary-500/30",
    glow: "rgba(168, 85, 247, 0.3)",
    fill: "from-purple-900/30",
  },
  green: {
    bg: "bg-success-500/10",
    text: "text-success-400",
    border: "border-success-500/30",
    glow: "rgba(16, 185, 129, 0.3)",
    fill: "from-emerald-900/30",
  },
  red: {
    bg: "bg-error-500/10",
    text: "text-error-400",
    border: "border-error-500/30",
    glow: "rgba(239, 68, 68, 0.3)",
    fill: "from-red-900/30",
  },
  slate: {
    bg: "bg-base-700/50",
    text: "text-base-400",
    border: "border-base-600",
    glow: "rgba(107, 114, 128, 0.3)",
    fill: "from-base-700/50",
  },
};

interface CollapsibleColumnProps {
  tasks: Task[];
  agents: Agent[];
  onTaskSelect: (taskId: string) => void;
  isLoading?: boolean;
  label?: string;
  icon?: React.ReactNode;
  color?: string;
  defaultExpanded?: boolean;
  selectedTaskIds?: Set<string>;
  onToggleSelection?: (taskId: string, event: React.MouseEvent) => void;
  status?: string;
  hideWhenEmpty?: boolean;
}

export function CollapsibleColumn({
  tasks,
  agents,
  onTaskSelect,
  isLoading,
  label = "Archived",
  icon = <Archive className="w-4 h-4" />,
  color = "slate",
  defaultExpanded = false,
  selectedTaskIds = new Set(),
  onToggleSelection,
  status,
  hideWhenEmpty = false,
}: CollapsibleColumnProps) {
  const [isOpen, setIsOpen] = useState(defaultExpanded);
  const [visibleCount, setVisibleCount] = useState(COLUMN_PAGE_SIZE);

  const colors = COLLAPSIBLE_COLORS[color] || COLLAPSIBLE_COLORS.slate;

  if (!isLoading && tasks.length === 0 && hideWhenEmpty) {
    return null;
  }

  const fillPercent = Math.min(tasks.length / 20, 1) * 100;
  const needsPagination = tasks.length > PAGINATION_THRESHOLD;
  const visibleTasks = needsPagination
    ? tasks.slice(0, visibleCount)
    : tasks;
  const hiddenCount = tasks.length - visibleCount;
  const hasMore = needsPagination && visibleCount < tasks.length;
  const allExpanded = visibleCount >= tasks.length;

  return (
    <div
      className={cn(
        "flex flex-col animate-fade-in relative",
        !isOpen && "rounded-xl overflow-hidden",
      )}
      style={{
        width: isOpen ? "var(--spacing-column-width)" : "56px",
        transition: "width 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
      }}
    >
      {/* Collapsed: fill bar (pointer-events-none so clicks pass through) */}
      {!isOpen && (
        <div
          className={cn(
            "absolute bottom-0 left-0 right-0 bg-gradient-to-t to-transparent transition-all duration-500 pointer-events-none",
            colors.fill,
          )}
          style={{ height: `${fillPercent}%` }}
        />
      )}

      {/* Expanded: header matching KanbanColumn design */}
      {isOpen && (
        <button
          onClick={() => setIsOpen(false)}
          className="flex items-center justify-between mb-4 pb-3 border-b border-border relative w-full text-left group"
        >
          <div
            className="absolute top-0 left-0 right-0 h-0.5 rounded-full"
            style={{
              background: `linear-gradient(90deg, ${colors.glow}, transparent)`,
            }}
          />
          <div className="flex items-center gap-2">
            <span className={colors.text}>{icon}</span>
            <span className="text-xs font-bold text-text-secondary uppercase tracking-wider">
              {label}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "text-xs font-bold px-2.5 py-1 rounded-full",
                colors.bg,
                colors.text,
              )}
            >
              {tasks.length}
            </span>
            <ChevronLeft className="w-4 h-4 text-text-muted group-hover:text-text-primary transition-colors" />
          </div>
        </button>
      )}

      {/* Collapsed: header */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2 justify-center flex-col py-2 mb-4 w-full text-left transition-all group"
        >
          <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-text-primary transition-colors" />
          <span
            className={cn(
              "text-xs font-bold px-2 py-1 rounded-full",
              colors.bg,
              colors.text,
            )}
          >
            {tasks.length}
          </span>
        </button>
      )}

      {/* Expanded: task list with regular TaskCard */}
      {isOpen && (
        <div className="flex-1 space-y-3 overflow-y-auto pr-1 pb-4 animate-fade-in">
          {isLoading ? (
            <>
              <div className="shimmer h-28 rounded-xl" />
              <div className="shimmer h-28 rounded-xl" />
            </>
          ) : tasks.length === 0 && status ? (
            <EmptyColumnState status={status} />
          ) : (
            <>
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

              {needsPagination && (
                <div className="pt-2 space-y-2">
                  {hasMore && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setVisibleCount((prev) =>
                          Math.min(prev + COLUMN_PAGE_SIZE, tasks.length),
                        );
                      }}
                      className={cn(
                        "w-full py-2.5 px-3 rounded-lg text-xs font-bold",
                        "flex items-center justify-center gap-2",
                        "bg-base-800/50 text-base-400 border border-dashed border-base-700",
                        "hover:bg-base-800 hover:text-base-200 hover:border-base-600",
                        "transition-all",
                      )}
                    >
                      <ChevronDown className="w-4 h-4" />
                      Load more ({hiddenCount} remaining)
                    </button>
                  )}
                  {allExpanded && tasks.length > COLUMN_PAGE_SIZE && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setVisibleCount(COLUMN_PAGE_SIZE);
                      }}
                      className={cn(
                        "w-full py-2 px-3 rounded-lg text-xs font-medium",
                        "flex items-center justify-center gap-2",
                        "text-base-500 hover:text-base-300",
                        "transition-all",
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
      )}

      {/* Collapsed: vertical label */}
      {!isOpen && tasks.length > 0 && (
        <div className={cn("flex-1 flex flex-col items-center justify-center relative z-10 opacity-60", colors.text)}>
          <span className="mb-3">{icon}</span>
          <span
            className="text-xs font-medium tracking-wider whitespace-nowrap"
            style={{
              writingMode: "vertical-rl",
              textOrientation: "mixed",
            }}
          >
            {label.toUpperCase()}
          </span>
        </div>
      )}
    </div>
  );
}

// ============================================
// EmptyColumnState
// ============================================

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
