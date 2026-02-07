/**
 * Loading and empty state components.
 * 
 * Includes:
 * - Spinner: Animated loading indicator
 * - Skeleton: Shimmer loading placeholders
 * - EmptyState: Configurable empty states with icons and actions
 * - ErrorState: Error display with retry option
 */

import { type ReactNode } from "react";
import { cn } from "../lib/utils";
import { 
  Inbox, 
  Bot, 
  MessageSquare, 
  Search, 
  AlertTriangle,
  Plus,
  RefreshCw,
  FileText,
  Users,
  Zap
} from "lucide-react";

// ============================================
// Loading Spinner
// ============================================

interface SpinnerProps {
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const STAGGER_DELAY = 0.1;

const spinnerSizes = {
  xs: "w-3 h-3",
  sm: "w-4 h-4",
  md: "w-6 h-6",
  lg: "w-8 h-8",
  xl: "w-12 h-12",
};

export function Spinner({ size = "md", className }: SpinnerProps) {
  return (
    <svg 
      className={cn("animate-spin", spinnerSizes[size], className)}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

// ============================================
// Full Page Loading
// ============================================

interface LoadingPageProps {
  message?: string;
}

export function LoadingPage({ message = "Loading..." }: LoadingPageProps) {
  return (
    <div className="min-h-screen bg-bg-main flex items-center justify-center">
      <div className="text-center">
        <div className="relative">
          <Spinner size="xl" className="mx-auto text-accent-500 mb-4" />
          <div className="absolute inset-0 animate-ping">
            <Spinner size="xl" className="mx-auto text-accent-500 opacity-20" />
          </div>
        </div>
        <p className="text-text-secondary animate-pulse">{message}</p>
      </div>
    </div>
  );
}

// ============================================
// Inline Loading
// ============================================

interface LoadingInlineProps {
  message?: string;
  size?: "sm" | "md" | "lg";
}

export function LoadingInline({ message, size = "md" }: LoadingInlineProps) {
  return (
    <div className="flex items-center justify-center py-8 gap-3">
      <Spinner size={size} className="text-accent-500" />
      {message && (
        <span className="text-text-secondary text-sm">{message}</span>
      )}
    </div>
  );
}

// ============================================
// Skeleton Components (Shimmer Effect)
// ============================================

interface SkeletonProps {
  className?: string;
  animate?: boolean;
}

export function Skeleton({ className, animate = true }: SkeletonProps) {
  return (
    <div 
      className={cn(
        "bg-base-700 rounded",
        animate && "shimmer",
        className
      )} 
    />
  );
}

export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton 
          key={i} 
          className={cn(
            "h-4",
            i === lines - 1 ? "w-3/4" : "w-full"
          )} 
        />
      ))}
    </div>
  );
}

export function SkeletonAvatar({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const sizes = {
    sm: "w-8 h-8",
    md: "w-10 h-10",
    lg: "w-12 h-12",
  };
  return <Skeleton className={cn("rounded-full", sizes[size])} />;
}

export function SkeletonButton({ width = "w-24" }: { width?: string }) {
  return <Skeleton className={cn("h-9 rounded-lg", width)} />;
}

// Task Card Skeleton
export function SkeletonTaskCard() {
  return (
    <div className="task-card p-4">
      {/* Header badges */}
      <div className="flex items-center gap-2 mb-3">
        <Skeleton className="h-6 w-16 rounded-lg" />
        <Skeleton className="h-5 w-20 rounded-md" />
      </div>
      
      {/* Title */}
      <Skeleton className="h-5 w-4/5 mb-2" />
      
      {/* Description */}
      <Skeleton className="h-4 w-full mb-1" />
      <Skeleton className="h-4 w-2/3 mb-3" />
      
      {/* Divider */}
      <div className="h-px bg-border mb-3" />
      
      {/* Footer */}
      <div className="flex items-center justify-between">
        <div className="flex -space-x-2">
          <SkeletonAvatar size="sm" />
          <SkeletonAvatar size="sm" />
        </div>
        <Skeleton className="h-4 w-16" />
      </div>
    </div>
  );
}

// Agent Card Skeleton
export function SkeletonAgentCard() {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-3 mb-3">
        <SkeletonAvatar size="lg" />
        <div className="flex-1">
          <Skeleton className="h-5 w-24 mb-1" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton className="h-6 w-6 rounded-full" />
      </div>
      <SkeletonText lines={2} />
    </div>
  );
}

// Table Row Skeleton
export function SkeletonTableRow({ columns = 4 }: { columns?: number }) {
  return (
    <tr className="border-b border-border">
      {Array.from({ length: columns }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <Skeleton className="h-4 w-full" />
        </td>
      ))}
    </tr>
  );
}

// List Skeleton
export function SkeletonList({ 
  count = 3, 
  type = "card" 
}: { 
  count?: number; 
  type?: "card" | "task" | "agent" | "row";
}) {
  const Component = {
    card: SkeletonTaskCard,
    task: SkeletonTaskCard,
    agent: SkeletonAgentCard,
    row: () => <Skeleton className="h-16 w-full rounded-lg" />,
  }[type];

  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="animate-fade-in" style={{ animationDelay: `${i * STAGGER_DELAY}s` }}>
          <Component />
        </div>
      ))}
    </div>
  );
}

// Kanban Column Skeleton
export function SkeletonKanbanColumn() {
  return (
    <div className="w-[--spacing-column-width] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton className="h-6 w-8 rounded-full" />
      </div>
      
      {/* Cards */}
      <div className="space-y-3">
        <SkeletonTaskCard />
        <SkeletonTaskCard />
      </div>
    </div>
  );
}

// ============================================
// Empty States
// ============================================

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ 
  icon, 
  title, 
  description, 
  action,
  className 
}: EmptyStateProps) {
  return (
    <div className={cn("empty-state", className)}>
      {icon && (
        <div className="w-16 h-16 rounded-2xl bg-bg-muted flex items-center justify-center mb-4 text-text-muted">
          {icon}
        </div>
      )}
      <h3 className="empty-state-title">{title}</h3>
      {description && (
        <p className="empty-state-description">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// Pre-configured empty states
export function NoTasksEmpty({ onCreateTask }: { onCreateTask?: () => void }) {
  return (
    <EmptyState
      icon={<Inbox className="w-8 h-8" />}
      title="No tasks yet"
      description="Create your first task to get started with Mission Control"
      action={onCreateTask && (
        <button onClick={onCreateTask} className="btn btn-primary">
          <Plus className="w-4 h-4" />
          Create Task
        </button>
      )}
    />
  );
}

export function NoAgentsEmpty() {
  return (
    <EmptyState
      icon={<Bot className="w-8 h-8" />}
      title="No agents configured"
      description="Add agents to your team to start delegating tasks"
    />
  );
}

export function NoMessagesEmpty() {
  return (
    <EmptyState
      icon={<MessageSquare className="w-8 h-8" />}
      title="No messages yet"
      description="Be the first to comment on this task"
    />
  );
}

export function NoResultsEmpty({ query }: { query?: string }) {
  return (
    <EmptyState
      icon={<Search className="w-8 h-8" />}
      title="No results found"
      description={query ? `No matches for "${query}"` : "Try adjusting your search or filters"}
    />
  );
}

export function NoActivitiesEmpty() {
  return (
    <EmptyState
      icon={<Zap className="w-8 h-8" />}
      title="No recent activity"
      description="Activity will appear here as agents work on tasks"
    />
  );
}

export function NoSkillsEmpty() {
  return (
    <EmptyState
      icon={<FileText className="w-8 h-8" />}
      title="No skills available"
      description="Skills will be synced from OpenClaw"
    />
  );
}

export function NoAssigneesEmpty() {
  return (
    <EmptyState
      icon={<Users className="w-8 h-8" />}
      title="Unassigned"
      description="This task hasn't been assigned to any agents"
    />
  );
}

// Column-specific empty state
export function EmptyColumnState({ status }: { status: string }) {
  const config: Record<string, { icon: ReactNode; message: string }> = {
    inbox: { 
      icon: <Inbox className="w-6 h-6" />, 
      message: "No new tasks" 
    },
    assigned: { 
      icon: <Users className="w-6 h-6" />, 
      message: "No assigned tasks" 
    },
    in_progress: { 
      icon: <Zap className="w-6 h-6" />, 
      message: "No tasks in progress" 
    },
    review: { 
      icon: <Search className="w-6 h-6" />, 
      message: "No tasks in review" 
    },
    done: { 
      icon: <FileText className="w-6 h-6" />, 
      message: "No completed tasks" 
    },
    blocked: { 
      icon: <AlertTriangle className="w-6 h-6" />, 
      message: "No blocked tasks" 
    },
  };

  const { icon, message } = config[status] || { 
    icon: <Inbox className="w-6 h-6" />, 
    message: "No tasks" 
  };

  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <div className="w-12 h-12 rounded-xl bg-bg-muted flex items-center justify-center mb-3 text-text-muted">
        {icon}
      </div>
      <p className="text-sm text-text-muted">{message}</p>
    </div>
  );
}

// ============================================
// Error State
// ============================================

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({ 
  title = "Something went wrong",
  message = "An error occurred while loading the data", 
  onRetry,
  className
}: ErrorStateProps) {
  return (
    <div className={cn("empty-state", className)}>
      <div className="w-16 h-16 rounded-2xl bg-error-500/10 flex items-center justify-center mb-4">
        <AlertTriangle className="w-8 h-8 text-error-500" />
      </div>
      <h3 className="empty-state-title">{title}</h3>
      <p className="empty-state-description">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn btn-secondary mt-4">
          <RefreshCw className="w-4 h-4" />
          Try Again
        </button>
      )}
    </div>
  );
}

// ============================================
// Offline State
// ============================================

export function OfflineState() {
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
      <div className="toast toast-warning flex items-center gap-2 px-4 py-2 rounded-lg shadow-lg">
        <div className="w-2 h-2 rounded-full bg-warning-500 animate-pulse" />
        <span className="text-sm font-medium">You&apos;re offline</span>
      </div>
    </div>
  );
}

// ============================================
// Exports
// ============================================

export default {
  Spinner,
  LoadingPage,
  LoadingInline,
  Skeleton,
  SkeletonText,
  SkeletonAvatar,
  SkeletonButton,
  SkeletonTaskCard,
  SkeletonAgentCard,
  SkeletonTableRow,
  SkeletonList,
  SkeletonKanbanColumn,
  EmptyState,
  NoTasksEmpty,
  NoAgentsEmpty,
  NoMessagesEmpty,
  NoResultsEmpty,
  NoActivitiesEmpty,
  NoSkillsEmpty,
  NoAssigneesEmpty,
  EmptyColumnState,
  ErrorState,
  OfflineState,
};
