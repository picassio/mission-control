/**
 * Loading and empty state components.
 */

import { ReactNode } from "react";

// ============================================
// Loading Spinner
// ============================================

interface SpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function Spinner({ size = "md", className = "" }: SpinnerProps) {
  const sizeClasses = {
    sm: "h-4 w-4",
    md: "h-6 w-6",
    lg: "h-8 w-8",
  };
  
  return (
    <svg 
      className={`animate-spin ${sizeClasses[size]} ${className}`}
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
    <div className="min-h-screen bg-[--color-bg-main] flex items-center justify-center">
      <div className="text-center">
        <Spinner size="lg" className="mx-auto text-blue-600 mb-4" />
        <p className="text-[--color-text-secondary]">{message}</p>
      </div>
    </div>
  );
}

// ============================================
// Inline Loading
// ============================================

interface LoadingInlineProps {
  message?: string;
}

export function LoadingInline({ message }: LoadingInlineProps) {
  return (
    <div className="flex items-center justify-center py-8">
      <Spinner size="md" className="text-blue-600" />
      {message && (
        <span className="ml-2 text-[--color-text-secondary]">{message}</span>
      )}
    </div>
  );
}

// ============================================
// Skeleton Loading
// ============================================

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = "" }: SkeletonProps) {
  return (
    <div 
      className={`animate-pulse bg-[--color-border] rounded ${className}`} 
    />
  );
}

export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton 
          key={i} 
          className={`h-4 ${i === lines - 1 ? "w-3/4" : "w-full"}`} 
        />
      ))}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="bg-[--color-bg-card] rounded-lg border border-[--color-border] p-4">
      <Skeleton className="h-5 w-3/4 mb-3" />
      <SkeletonText lines={2} />
      <div className="flex gap-2 mt-4">
        <Skeleton className="h-6 w-16 rounded-full" />
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
    </div>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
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
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="text-center py-12 px-4">
      {icon && (
        <div className="mx-auto w-12 h-12 bg-[--color-bg-main] rounded-full flex items-center justify-center mb-4 text-2xl">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-medium text-[--color-text-primary] mb-1">
        {title}
      </h3>
      {description && (
        <p className="text-[--color-text-secondary] mb-4 max-w-sm mx-auto">
          {description}
        </p>
      )}
      {action && <div>{action}</div>}
    </div>
  );
}

// Pre-configured empty states
export function NoTasksEmpty({ onCreateTask }: { onCreateTask?: () => void }) {
  return (
    <EmptyState
      icon="📋"
      title="No tasks yet"
      description="Create your first task to get started"
      action={onCreateTask && (
        <button
          onClick={onCreateTask}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
        >
          Create Task
        </button>
      )}
    />
  );
}

export function NoAgentsEmpty() {
  return (
    <EmptyState
      icon="🤖"
      title="No agents configured"
      description="Run the seed script to add agents"
    />
  );
}

export function NoMessagesEmpty() {
  return (
    <EmptyState
      icon="💬"
      title="No messages yet"
      description="Be the first to comment on this task"
    />
  );
}

export function NoResultsEmpty({ query }: { query?: string }) {
  return (
    <EmptyState
      icon="🔍"
      title="No results found"
      description={query ? `No matches for "${query}"` : "Try adjusting your filters"}
    />
  );
}

// ============================================
// Error State
// ============================================

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({ message = "Something went wrong", onRetry }: ErrorStateProps) {
  return (
    <div className="text-center py-12 px-4">
      <div className="mx-auto w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-4 text-2xl">
        ⚠️
      </div>
      <h3 className="text-lg font-medium text-[--color-text-primary] mb-1">
        Error
      </h3>
      <p className="text-[--color-text-secondary] mb-4">
        {message}
      </p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
        >
          Try Again
        </button>
      )}
    </div>
  );
}
