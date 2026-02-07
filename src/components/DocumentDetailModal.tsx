/**
 * Document Detail Modal
 *
 * Shows full document content with Markdown rendering.
 * Uses the base Modal component.
 */

import { useRef } from "react";
import { Calendar, FolderOpen, Hash } from "lucide-react";
import { Modal } from "./Modal";
import { MarkdownViewer } from "./MarkdownViewer";
import { ScrollButtons } from "./ScrollButtons";
import { useDocumentContent } from "../hooks/useDocuments";
import { cn } from "../lib/utils";
import type { Document } from "../lib/database.types";

interface DocumentWithAgent extends Document {
  agents?: {
    id: string;
    name: string;
    avatar_emoji: string;
  } | null;
}

interface DocumentDetailModalProps {
  document: DocumentWithAgent;
  isOpen: boolean;
  onClose: () => void;
}

// Type styling
const TYPE_CONFIG: Record<
  string,
  { label: string; color: string; icon: string }
> = {
  deliverable: {
    label: "Deliverable",
    color: "bg-emerald-500/20 text-emerald-400",
    icon: "📦",
  },
  research: {
    label: "Research",
    color: "bg-blue-500/20 text-blue-400",
    icon: "🔬",
  },
  protocol: {
    label: "Protocol",
    color: "bg-purple-500/20 text-purple-400",
    icon: "📋",
  },
  draft: {
    label: "Draft",
    color: "bg-amber-500/20 text-amber-400",
    icon: "📝",
  },
  reference: {
    label: "Reference",
    color: "bg-gray-500/20 text-gray-400",
    icon: "📚",
  },
  template: {
    label: "Template",
    color: "bg-pink-500/20 text-pink-400",
    icon: "📄",
  },
};

function formatFileSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function DocumentDetailModal({
  document,
  isOpen,
  onClose,
}: DocumentDetailModalProps) {
  const { data: content, isLoading, error } = useDocumentContent(document.id);
  const typeConfig = TYPE_CONFIG[document.type] || TYPE_CONFIG.deliverable;
  const contentRef = useRef<HTMLDivElement>(null);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-3">
          <span className="text-xl">{typeConfig.icon}</span>
          <span className="truncate">{document.title}</span>
        </div>
      }
      size="xl"
    >
      <div className="space-y-4">
        {/* Metadata */}
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {/* Type badge */}
          <span
            className={cn(
              "px-2.5 py-1 rounded-full text-xs font-medium",
              typeConfig.color,
            )}
          >
            {typeConfig.label}
          </span>

          {/* Agent */}
          {document.agents && (
            <div className="flex items-center gap-1.5 text-text-muted">
              <span>{document.agents.avatar_emoji}</span>
              <span>{document.agents.name}</span>
            </div>
          )}

          {/* Date */}
          <div className="flex items-center gap-1.5 text-text-muted">
            <Calendar className="w-3.5 h-3.5" />
            <span>{formatDate(document.updated_at)}</span>
          </div>

          {/* File size */}
          {document.file_size && (
            <div className="flex items-center gap-1.5 text-text-muted">
              <Hash className="w-3.5 h-3.5" />
              <span>{formatFileSize(document.file_size)}</span>
            </div>
          )}
        </div>

        {/* File path */}
        {document.file_path && (
          <div className="flex items-center gap-2 text-xs text-text-muted bg-bg-main px-3 py-2 rounded-lg">
            <FolderOpen className="w-3.5 h-3.5 flex-shrink-0" />
            <code className="font-mono truncate">
              {document.agents?.name?.toLowerCase()}/{document.file_path}
            </code>
          </div>
        )}

        {/* Tags */}
        {document.tags && document.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {document.tags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 text-xs rounded bg-bg-hover text-text-muted"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Content */}
        <div className="relative">
          <ScrollButtons scrollRef={contentRef} className="absolute right-2 bottom-3" />
          <div
            ref={contentRef}
            className="bg-bg-main rounded-lg border border-border p-6 max-h-[60vh] overflow-y-auto overflow-x-hidden min-w-0"
          >
          {isLoading ? (
            <div className="animate-pulse space-y-4">
              <div className="h-6 bg-bg-hover rounded w-3/4" />
              <div className="h-4 bg-bg-hover rounded w-full" />
              <div className="h-4 bg-bg-hover rounded w-5/6" />
              <div className="h-4 bg-bg-hover rounded w-2/3" />
              <div className="h-4 bg-bg-hover rounded w-4/5" />
            </div>
          ) : error ? (
            <div className="text-error-500 text-sm">
              Failed to load document content
            </div>
          ) : (
            <MarkdownViewer content={content || ""} />
          )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default DocumentDetailModal;
