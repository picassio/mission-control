/**
 * Lazy-loaded Rich Text Editor
 * 
 * Uses React.lazy to defer loading TipTap until needed.
 * Falls back to a simple textarea while loading.
 */

import { Suspense, lazy, useState, useEffect } from "react";
import { Skeleton } from "./LoadingStates";

// Lazy load the full editor
const RichTextEditor = lazy(() =>
  import("./RichTextEditor").then((module) => ({
    default: module.RichTextEditor,
  }))
);

const RichTextViewer = lazy(() =>
  import("./RichTextEditor").then((module) => ({
    default: module.RichTextViewer,
  }))
);

// ============================================
// Editor Skeleton
// ============================================

function EditorSkeleton({ minHeight = "120px" }: { minHeight?: string }) {
  return (
    <div className="border border-border rounded-lg overflow-hidden">
      {/* Toolbar skeleton */}
      <div className="flex items-center gap-1 p-2 border-b border-border bg-bg-muted/50">
        <Skeleton className="w-7 h-7 rounded" />
        <Skeleton className="w-7 h-7 rounded" />
        <div className="w-px h-5 bg-border mx-1" />
        <Skeleton className="w-7 h-7 rounded" />
        <Skeleton className="w-7 h-7 rounded" />
        <Skeleton className="w-7 h-7 rounded" />
        <div className="w-px h-5 bg-border mx-1" />
        <Skeleton className="w-7 h-7 rounded" />
        <Skeleton className="w-7 h-7 rounded" />
      </div>
      {/* Content skeleton */}
      <div className="p-3" style={{ minHeight }}>
        <Skeleton className="h-4 w-3/4 mb-2" />
        <Skeleton className="h-4 w-full mb-2" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  );
}

// ============================================
// Viewer Skeleton
// ============================================

function ViewerSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
    </div>
  );
}

// ============================================
// Simple Fallback Textarea
// ============================================

interface FallbackTextareaProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minHeight?: string;
}

function FallbackTextarea({
  value,
  onChange,
  placeholder,
  minHeight = "120px",
}: FallbackTextareaProps) {
  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <div className="px-3 py-2 border-b border-border bg-bg-muted/50 text-xs text-text-muted">
        Loading editor...
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full p-3 bg-transparent border-none resize-none focus:outline-none text-text-primary"
        style={{ minHeight }}
      />
    </div>
  );
}

// ============================================
// Lazy Editor Wrapper
// ============================================

interface LazyRichTextEditorProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  editable?: boolean;
  autoFocus?: boolean;
  minHeight?: string;
  maxHeight?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  fallbackToTextarea?: boolean;
}

export function LazyRichTextEditor({
  value = "",
  onChange,
  placeholder,
  fallbackToTextarea = false,
  ...props
}: LazyRichTextEditorProps) {
  const [localValue, setLocalValue] = useState(value);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  const handleChange = (newValue: string) => {
    setLocalValue(newValue);
    onChange?.(newValue);
  };

  const fallback = fallbackToTextarea ? (
    <FallbackTextarea
      value={localValue}
      onChange={handleChange}
      placeholder={placeholder}
      minHeight={props.minHeight}
    />
  ) : (
    <EditorSkeleton minHeight={props.minHeight} />
  );

  return (
    <Suspense fallback={fallback}>
      <RichTextEditor
        value={localValue}
        onChange={handleChange}
        placeholder={placeholder}
        {...props}
      />
    </Suspense>
  );
}

// ============================================
// Lazy Viewer Wrapper
// ============================================

interface LazyRichTextViewerProps {
  content: string;
  className?: string;
}

export function LazyRichTextViewer({ content, className }: LazyRichTextViewerProps) {
  return (
    <Suspense fallback={<ViewerSkeleton />}>
      <RichTextViewer content={content} className={className} />
    </Suspense>
  );
}

// ============================================
// Exports
// ============================================

export default LazyRichTextEditor;
