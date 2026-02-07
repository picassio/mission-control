/**
 * Documents Page - Browse agent deliverables and research
 *
 * Features:
 * - List documents with filters (agent, type, search)
 * - Document cards with preview
 * - Document detail modal with full content
 * - Scan workspace for new documents
 */

import { useState, useEffect } from "react";
import {
  FileText,
  Search,
  RefreshCw,
  FolderSearch,
  Calendar,
  FolderOpen,
  Trash2,
  ArrowLeft,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import {
  useDocuments,
  useScanDocuments,
  useDeleteDocument,
  type DocumentWithAgent,
} from "../hooks/useDocuments";
import { useAgents } from "../hooks";
import { DocumentDetailModal } from "../components/DocumentDetailModal";
import { SearchableDropdown } from "../components";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { useToast } from "../components/Toast";
import { cn } from "../lib/utils";
import type { DocumentFilters } from "../lib/queryKeys";

// Document type config
const TYPE_CONFIG: Record<
  string,
  { label: string; color: string; icon: string }
> = {
  deliverable: {
    label: "Deliverable",
    color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    icon: "📦",
  },
  research: {
    label: "Research",
    color: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    icon: "🔬",
  },
  protocol: {
    label: "Protocol",
    color: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    icon: "📋",
  },
  draft: {
    label: "Draft",
    color: "bg-amber-500/20 text-amber-400 border-amber-500/30",
    icon: "📝",
  },
  reference: {
    label: "Reference",
    color: "bg-gray-500/20 text-gray-400 border-gray-500/30",
    icon: "📚",
  },
  template: {
    label: "Template",
    color: "bg-pink-500/20 text-pink-400 border-pink-500/30",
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
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } else if (diffDays === 1) {
    return "Yesterday";
  } else if (diffDays < 7) {
    return `${diffDays} days ago`;
  } else {
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
}

const ITEMS_PER_PAGE = 24;
const PREVIEW_LENGTH = 150;

export function DocumentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState<DocumentFilters>({});
  const [selectedDoc, setSelectedDoc] = useState<DocumentWithAgent | null>(
    null,
  );
  const [deleteDoc, setDeleteDoc] = useState<DocumentWithAgent | null>(null);
  const [displayCount, setDisplayCount] = useState(ITEMS_PER_PAGE);

  const { data, isLoading, refetch } = useDocuments(filters);
  const { data: agents } = useAgents();
  const scanMutation = useScanDocuments();
  const deleteMutation = useDeleteDocument();
  const toast = useToast();

  // Handle doc query param to auto-open document detail
  const docIdParam = searchParams.get("doc");
  useEffect(() => {
    if (docIdParam && data?.documents) {
      const doc = data.documents.find((d) => d.id === docIdParam);
      if (doc) {
        setSelectedDoc(doc);
        // Clear the param after opening
        setSearchParams((prev) => {
          prev.delete("doc");
          return prev;
        });
      }
    }
  }, [docIdParam, data?.documents, setSearchParams]);

  const allDocuments = data?.documents || [];
  const documents = allDocuments.slice(0, displayCount);
  const hasMore = allDocuments.length > displayCount;
  const totalCount = data?.total || 0;

  const handleScan = async () => {
    try {
      const result = await scanMutation.mutateAsync({ autoRegister: true });
      if (result.registered > 0) {
        toast.success(
          "Documents Found",
          `Registered ${result.registered} new document(s)`,
        );
      } else if (result.scanned > 0) {
        toast.info(
          "Scan Complete",
          `All ${result.scanned} documents are already registered`,
        );
      } else {
        toast.info("Scan Complete", "No documents found in agent workspaces");
      }
      refetch();
    } catch (err) {
      toast.error("Scan Failed", (err as Error).message);
    }
  };

  const handleDelete = async () => {
    if (!deleteDoc) return;
    try {
      await deleteMutation.mutateAsync(deleteDoc.id);
      toast.success(
        "Document Deleted",
        `"${deleteDoc.title}" has been removed`,
      );
      setDeleteDoc(null);
      refetch();
    } catch (err) {
      toast.error("Delete Failed", (err as Error).message);
    }
  };

  // Reset pagination when filters change
  const updateFilters = (update: Partial<DocumentFilters>) => {
    setFilters((f) => ({ ...f, ...update }));
    setDisplayCount(ITEMS_PER_PAGE);
  };

  // Agent options for filter
  const agentOptions = [
    { value: "", label: "All Agents" },
    ...(agents?.map((a) => ({
      value: a.id,
      label: `${a.avatar_emoji} ${a.name}`,
    })) || []),
  ];

  // Type options for filter
  const typeOptions = [
    { value: "", label: "All Types" },
    ...Object.entries(TYPE_CONFIG).map(([k, v]) => ({
      value: k,
      label: `${v.icon} ${v.label}`,
    })),
  ];

  return (
    <div className="min-h-screen bg-bg-main">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-bg-card border-b border-border px-4 sm:px-6 py-4">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-text-muted mb-3">
          <Link
            to="/"
            className="flex items-center gap-1 hover:text-text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>
          <span>/</span>
          <span className="text-text-primary">Documents</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-accent-500/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-accent-500" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-text-primary">
                Documents
              </h1>
              <p className="text-sm text-text-muted">
                {totalCount} document{totalCount !== 1 ? "s" : ""} from agent
                workspaces
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleScan}
              disabled={scanMutation.isPending}
              className="btn btn-secondary flex items-center gap-2"
            >
              <FolderSearch
                className={cn(
                  "w-4 h-4",
                  scanMutation.isPending && "animate-pulse",
                )}
              />
              <span className="hidden sm:inline">Scan Workspaces</span>
              <span className="sm:hidden">Scan</span>
            </button>
            <button
              onClick={() => refetch()}
              disabled={isLoading}
              className="btn btn-secondary p-2"
            >
              <RefreshCw
                className={cn("w-4 h-4", isLoading && "animate-spin")}
              />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              type="search"
              placeholder="Search documents..."
              value={filters.search || ""}
              onChange={(e) =>
                updateFilters({ search: e.target.value || undefined })
              }
              className="input pl-10 w-full"
            />
          </div>

          <div className="flex gap-2">
            <div className="flex-1 sm:w-44">
              <SearchableDropdown
                value={filters.agentId || ""}
                onChange={(v) => updateFilters({ agentId: v || undefined })}
                options={agentOptions}
                placeholder="Agent"
              />
            </div>

            <div className="flex-1 sm:w-40">
              <SearchableDropdown
                value={filters.type || ""}
                onChange={(v) => updateFilters({ type: v || undefined })}
                options={typeOptions}
                placeholder="Type"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Document List */}
      <div className="p-4 sm:p-6">
        {isLoading ? (
          <DocumentsSkeleton />
        ) : documents.length === 0 ? (
          <EmptyState
            hasFilters={!!(filters.search || filters.agentId || filters.type)}
            onScan={handleScan}
            onClear={() => {
              setFilters({});
              setDisplayCount(ITEMS_PER_PAGE);
            }}
          />
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {documents.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  document={doc}
                  onClick={() => setSelectedDoc(doc)}
                  onDelete={() => setDeleteDoc(doc)}
                />
              ))}
            </div>

            {/* Load More */}
            {hasMore && (
              <div className="flex justify-center mt-6">
                <button
                  onClick={() => setDisplayCount((c) => c + ITEMS_PER_PAGE)}
                  className="btn btn-secondary px-6"
                >
                  Load More ({documents.length} of {totalCount})
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Document Detail Modal */}
      {selectedDoc && (
        <DocumentDetailModal
          document={selectedDoc}
          isOpen={true}
          onClose={() => setSelectedDoc(null)}
        />
      )}

      {/* Delete Confirmation */}
      {deleteDoc && (
        <ConfirmDialog
          isOpen={true}
          title="Delete Document"
          message={`Are you sure you want to delete "${deleteDoc.title}"? This only removes the database record, not the file.`}
          confirmText="Delete"
          variant="danger"
          isLoading={deleteMutation.isPending}
          onConfirm={handleDelete}
          onCancel={() => setDeleteDoc(null)}
        />
      )}
    </div>
  );
}

// ============================================================================
// Sub-components
// ============================================================================

interface DocumentCardProps {
  document: DocumentWithAgent;
  onClick: () => void;
  onDelete: () => void;
}

function DocumentCard({ document, onClick, onDelete }: DocumentCardProps) {
  const typeConfig = TYPE_CONFIG[document.type] || TYPE_CONFIG.deliverable;

  return (
    <div
      className={cn(
        "bg-bg-card rounded-xl border border-border overflow-hidden",
        "hover:border-border-hover hover:shadow-lg transition-all cursor-pointer",
        "group",
      )}
      onClick={onClick}
    >
      <div className="p-4">
        {/* Header */}
        <div className="flex items-start gap-3 mb-3">
          <span className="text-2xl flex-shrink-0">{typeConfig.icon}</span>
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-text-primary truncate group-hover:text-accent-400 transition-colors">
              {document.title}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <span
                className={cn(
                  "px-2 py-0.5 rounded text-[10px] font-medium border",
                  typeConfig.color,
                )}
              >
                {typeConfig.label}
              </span>
              {document.file_size && (
                <span className="text-[10px] text-text-muted">
                  {formatFileSize(document.file_size)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Preview */}
        {document.content && (
          <p className="text-sm text-text-muted line-clamp-2 mb-3">
            {document.content.replace(/^#.*\n?/gm, "").substring(0, PREVIEW_LENGTH)}
          </p>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between text-xs text-text-muted">
          <div className="flex items-center gap-3">
            {/* Agent */}
            {document.agents && (
              <div className="flex items-center gap-1">
                <span>{document.agents.avatar_emoji}</span>
                <span>{document.agents.name}</span>
              </div>
            )}

            {/* Date */}
            <div className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              <span>{formatDate(document.updated_at)}</span>
            </div>
          </div>

          {/* Delete button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="p-1.5 rounded hover:bg-error-500/10 text-text-muted hover:text-error-500 transition-colors opacity-0 group-hover:opacity-100"
            title="Delete document record"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* File path footer */}
      {document.file_path && (
        <div className="px-4 py-2 bg-bg-main border-t border-border text-[10px] text-text-muted font-mono truncate flex items-center gap-1.5">
          <FolderOpen className="w-3 h-3 flex-shrink-0" />
          {document.file_path}
        </div>
      )}
    </div>
  );
}

function EmptyState({
  hasFilters,
  onScan,
  onClear,
}: {
  hasFilters: boolean;
  onScan: () => void;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 rounded-full bg-bg-card border border-border flex items-center justify-center mb-4">
        <FileText className="w-8 h-8 text-text-muted" />
      </div>
      <h3 className="text-lg font-medium text-text-primary mb-2">
        {hasFilters ? "No documents match your filters" : "No documents yet"}
      </h3>
      <p className="text-sm text-text-muted max-w-md mb-6">
        {hasFilters
          ? "Try adjusting your search or filters"
          : "Scan agent workspaces to discover deliverables and research documents"}
      </p>
      <div className="flex gap-3">
        {hasFilters && (
          <button onClick={onClear} className="btn btn-secondary">
            Clear Filters
          </button>
        )}
        <button
          onClick={onScan}
          className="btn btn-primary flex items-center gap-2"
        >
          <FolderSearch className="w-4 h-4" />
          Scan Workspaces
        </button>
      </div>
    </div>
  );
}

function DocumentsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div
          key={i}
          className="bg-bg-card rounded-xl border border-border p-4 space-y-3 animate-pulse"
        >
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded bg-bg-hover" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 bg-bg-hover rounded" />
              <div className="h-3 w-1/3 bg-bg-hover rounded" />
            </div>
          </div>
          <div className="h-12 bg-bg-hover rounded" />
          <div className="flex justify-between">
            <div className="h-3 w-24 bg-bg-hover rounded" />
            <div className="h-3 w-16 bg-bg-hover rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default DocumentsPage;
