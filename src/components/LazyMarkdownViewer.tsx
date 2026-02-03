/**
 * Lazy-loaded Markdown Viewer
 * 
 * Defers loading react-markdown until needed to reduce initial bundle size.
 */

import { Suspense, lazy } from "react";
import { Skeleton } from "./LoadingStates";

const MarkdownViewer = lazy(() =>
  import("./MarkdownViewer").then((module) => ({
    default: module.MarkdownViewer,
  }))
);

function ViewerSkeleton() {
  return (
    <div className="space-y-1.5">
      <Skeleton className="h-3.5 w-full" />
      <Skeleton className="h-3.5 w-3/4" />
    </div>
  );
}

interface LazyMarkdownViewerProps {
  content: string;
  className?: string;
}

export function LazyMarkdownViewer({ content, className }: LazyMarkdownViewerProps) {
  // For very short content, render inline to avoid loading spinner
  if (content.length < 100 && !content.includes("\n") && !content.includes("`")) {
    return <span className={className}>{content}</span>;
  }

  return (
    <Suspense fallback={<ViewerSkeleton />}>
      <MarkdownViewer content={content} className={className} />
    </Suspense>
  );
}

export default LazyMarkdownViewer;
