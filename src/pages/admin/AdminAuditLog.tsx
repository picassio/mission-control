/**
 * Admin audit log page.
 */

import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { AdminLayout } from "./AdminLayout";
import { Skeleton, EmptyState } from "../../components/LoadingStates";
import { Pagination, PaginationInfo } from "../../components/Pagination";
import type { AuditLog } from "../../lib/database.types";

export function AdminAuditLog() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 50;

  const fetchLogs = async () => {
    setLoading(true);
    try {
      // Get count first
      let countQuery = supabase
        .from("audit_logs")
        .select("*", { count: "exact", head: true });

      if (filter !== "all") {
        countQuery = countQuery.eq("type", filter);
      }

      const { count } = await countQuery;
      setTotalCount(count || 0);

      // Then get data
      let query = supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);

      if (filter !== "all") {
        query = query.eq("type", filter);
      }

      const { data, error } = await query;

      if (error) throw error;
      setLogs(data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [filter, page]);

  const logTypes = [
    "all",
    "login",
    "logout",
    "role_change",
    "config_update",
    "user_created",
  ];

  return (
    <AdminLayout title="Audit Log">
      <div className="space-y-4">
        {/* Header & Filters */}
        <div className="flex flex-wrap justify-between items-center gap-4">
          <p className="text-[--color-text-secondary]">
            Security and activity audit trail
          </p>

          <div className="flex items-center gap-2">
            <select
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 bg-[--color-bg-main] border border-[--color-border] rounded-md text-sm"
            >
              {logTypes.map((type) => (
                <option key={type} value={type}>
                  {type === "all" ? "All Events" : type.replace("_", " ")}
                </option>
              ))}
            </select>

            <button
              onClick={fetchLogs}
              className="px-3 py-1.5 text-sm bg-[--color-bg-main] rounded-md hover:bg-[--color-border]"
            >
              Refresh
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md flex justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)}>✕</button>
          </div>
        )}

        {/* Logs Table */}
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon="📋"
            title="No audit logs"
            description="Activity will be logged here as users interact with the system"
          />
        ) : (
          <>
            <div className="bg-[--color-bg-card] rounded-lg border border-[--color-border] overflow-hidden">
              <table className="w-full">
                <thead className="bg-[--color-bg-main]">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-[--color-text-muted] uppercase">
                      Timestamp
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-[--color-text-muted] uppercase">
                      Type
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-[--color-text-muted] uppercase">
                      Action
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-[--color-text-muted] uppercase">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-[--color-text-muted] uppercase">
                      IP Address
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[--color-border]">
                  {logs.map((log) => (
                    <LogRow key={log.id} log={log} />
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
              <PaginationInfo
                currentPage={page}
                pageSize={pageSize}
                totalItems={totalCount}
              />
              <Pagination
                currentPage={page}
                totalPages={Math.ceil(totalCount / pageSize)}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  );
}

interface LogRowProps {
  log: AuditLog;
}

function LogRow({ log }: LogRowProps) {
  const [expanded, setExpanded] = useState(false);

  const typeColors: Record<string, string> = {
    login: "bg-green-100 text-green-700",
    logout: "bg-gray-100 text-gray-700",
    role_change: "bg-purple-100 text-purple-700",
    config_update: "bg-blue-100 text-blue-700",
    user_created: "bg-yellow-100 text-yellow-700",
  };

  return (
    <>
      <tr
        className="hover:bg-[--color-bg-main] cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <td className="px-4 py-3 text-sm">
          {new Date(log.created_at).toLocaleString()}
        </td>
        <td className="px-4 py-3">
          <span
            className={`px-2 py-0.5 rounded text-xs font-medium ${typeColors[log.type] || "bg-gray-100 text-gray-700"}`}
          >
            {log.type}
          </span>
        </td>
        <td className="px-4 py-3 text-sm">
          {log.action || log.resource || "-"}
        </td>
        <td className="px-4 py-3">
          <span
            className={`px-2 py-0.5 rounded text-xs font-medium ${
              log.success
                ? "bg-green-100 text-green-700"
                : "bg-red-100 text-red-700"
            }`}
          >
            {log.success ? "Success" : "Failed"}
          </span>
        </td>
        <td className="px-4 py-3 text-sm text-[--color-text-muted] font-mono">
          {log.ip_address || "-"}
        </td>
      </tr>

      {expanded && log.details && (
        <tr>
          <td colSpan={5} className="px-4 py-3 bg-[--color-bg-main]">
            <pre className="text-xs font-mono overflow-auto max-h-40">
              {JSON.stringify(log.details, null, 2)}
            </pre>
          </td>
        </tr>
      )}
    </>
  );
}

export default AdminAuditLog;
