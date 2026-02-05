/**
 * Admin Audit Log Page - TimeFlow-inspired activity log
 *
 * Features:
 * - Activity timeline
 * - Filter by type
 * - Search functionality
 * - Expandable details
 */

import { useState, useEffect, useCallback } from "react";
import {
  FileText,
  Search,
  RefreshCw,
  Filter,
  User,
  Bot,
  ClipboardList,
  Settings,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { AdminLayout } from "./AdminLayout";
import { supabase } from "../../lib/supabase";
import { formatRelativeTime } from "../../lib/formatters";

interface AuditEntry {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  user_id: string | null;
  agent_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

const ENTITY_ICONS: Record<string, typeof User> = {
  user: User,
  agent: Bot,
  task: ClipboardList,
  config: Settings,
};

const ENTITY_COLORS: Record<string, { bg: string; text: string }> = {
  user: { bg: "bg-blue-500/10", text: "text-blue-400" },
  agent: { bg: "bg-purple-500/10", text: "text-purple-400" },
  task: { bg: "bg-emerald-500/10", text: "text-emerald-400" },
  config: { bg: "bg-amber-500/10", text: "text-amber-400" },
};

export function AdminAuditLog() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("audit_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      setEntries(data || []);
    } catch (error) {
      console.error("Failed to load audit log:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  // Filter entries
  const filteredEntries = entries.filter((entry) => {
    const matchesSearch =
      searchQuery === "" ||
      entry.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.entity_type.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesType =
      filterType === "all" || entry.entity_type === filterType;

    return matchesSearch && matchesType;
  });

  // Get unique entity types for filter
  const entityTypes = [...new Set(entries.map((e) => e.entity_type))];

  return (
    <AdminLayout
      title="Audit Log"
      description="View system activity and changes"
      icon={<FileText className="w-6 h-6 text-accent-500" />}
      actions={
        <button
          onClick={loadEntries}
          disabled={loading}
          className="flex items-center gap-2 px-3 py-2 bg-base-800 hover:bg-base-700 border border-base-700 rounded-lg text-sm text-base-300 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      }
    >
      <div className="space-y-6">
        {/* Filters */}
        <div className="bg-base-900 rounded-xl border border-base-800 p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-base-500" />
              <input
                type="search"
                placeholder="Search actions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-base-800 border border-base-700 rounded-lg text-sm text-base-200 placeholder-base-500 focus:outline-none focus:ring-2 focus:ring-accent-500/50 focus:border-accent-500"
              />
            </div>

            {/* Type Filter */}
            <div className="relative">
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="appearance-none bg-base-800 border border-base-700 rounded-lg px-4 py-2.5 pr-10 text-sm text-base-200 focus:outline-none focus:ring-2 focus:ring-accent-500/50 focus:border-accent-500 cursor-pointer"
              >
                <option value="all">All Types</option>
                {entityTypes.map((type) => (
                  <option key={type} value={type}>
                    {type.charAt(0).toUpperCase() + type.slice(1)}
                  </option>
                ))}
              </select>
              <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-base-500 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Entries */}
        <div className="bg-base-900 rounded-xl border border-base-800 overflow-hidden">
          {loading ? (
            <AuditSkeleton />
          ) : filteredEntries.length === 0 ? (
            <EmptyState searchQuery={searchQuery} filterType={filterType} />
          ) : (
            <div className="divide-y divide-base-800">
              {filteredEntries.map((entry) => (
                <AuditRow
                  key={entry.id}
                  entry={entry}
                  isExpanded={expandedId === entry.id}
                  onToggle={() =>
                    setExpandedId(expandedId === entry.id ? null : entry.id)
                  }
                />
              ))}
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="flex items-center justify-between text-sm text-base-500">
          <span>
            Showing {filteredEntries.length} of {entries.length} entries
          </span>
          <span>Last 100 entries</span>
        </div>
      </div>
    </AdminLayout>
  );
}

// ============================================================================
// Sub-components
// ============================================================================

function AuditRow({
  entry,
  isExpanded,
  onToggle,
}: {
  entry: AuditEntry;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const Icon = ENTITY_ICONS[entry.entity_type] || FileText;
  const colors = ENTITY_COLORS[entry.entity_type] || {
    bg: "bg-base-800",
    text: "text-base-400",
  };

  return (
    <div className="hover:bg-base-800/50 transition-colors">
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-4 p-4 text-left"
      >
        {/* Icon */}
        <div className={cn("p-2 rounded-lg", colors.bg)}>
          <Icon className={cn("w-4 h-4", colors.text)} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-base-100">
              {formatAction(entry.action)}
            </span>
            <span
              className={cn(
                "px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider rounded",
                colors.bg,
                colors.text,
              )}
            >
              {entry.entity_type}
            </span>
          </div>
          <div className="text-xs text-base-500 mt-0.5">
            {formatRelativeTime(entry.created_at)}
            {entry.entity_id && (
              <span className="ml-2 font-mono opacity-60">
                ID: {entry.entity_id.slice(0, 8)}
              </span>
            )}
          </div>
        </div>

        {/* Expand */}
        {entry.details && (
          <div className="text-base-500">
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </div>
        )}
      </button>

      {/* Expanded Details */}
      {isExpanded && entry.details && (
        <div className="px-4 pb-4">
          <div className="bg-base-800 rounded-lg p-4 ml-14">
            <pre className="text-xs text-base-300 overflow-x-auto">
              {JSON.stringify(entry.details, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

function formatAction(action: string): string {
  return action
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function EmptyState({
  searchQuery,
  filterType,
}: {
  searchQuery: string;
  filterType: string;
}) {
  const hasFilters = searchQuery !== "" || filterType !== "all";

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4">
      <div className="w-12 h-12 rounded-full bg-base-800 flex items-center justify-center mb-3">
        <FileText className="w-6 h-6 text-base-600" />
      </div>
      <p className="text-sm font-medium text-base-300 mb-1">
        {hasFilters ? "No matching entries" : "No audit entries"}
      </p>
      <p className="text-xs text-base-500">
        {hasFilters
          ? "Try adjusting your filters"
          : "Activity will be logged here"}
      </p>
    </div>
  );
}

function AuditSkeleton() {
  return (
    <div className="divide-y divide-base-800">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex items-center gap-4 p-4">
          <div className="w-10 h-10 rounded-lg bg-base-800 animate-pulse" />
          <div className="flex-1">
            <div className="h-4 w-48 bg-base-800 rounded animate-pulse mb-2" />
            <div className="h-3 w-32 bg-base-800 rounded animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default AdminAuditLog;
