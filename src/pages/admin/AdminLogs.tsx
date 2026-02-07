/**
 * Admin Logs Page - View service logs in real-time
 *
 * Features:
 * - Multiple log sources (Gateway, Daemon, API, OpenClaw)
 * - Auto-refresh with configurable interval
 * - Search/filter logs
 * - Copy to clipboard
 */

import { useState, useEffect, useCallback, useRef } from "react";
import {
  FileText,
  RefreshCw,
  Copy,
  Check,
  Search,
  X,
  Play,
  Pause,
  ChevronDown,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { AdminLayout } from "./AdminLayout";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../components/Toast";

interface LogSource {
  id: string;
  name: string;
  description: string;
  type: "systemd" | "file" | "tmux";
}

const AGENT_API_URL =
  import.meta.env.VITE_AGENT_API_URL || "http://localhost:3002";
const POLL_INTERVAL = 5000;
const COPY_FEEDBACK_MS = 2000;

export function AdminLogs() {
  const [sources, setSources] = useState<LogSource[]>([]);
  const [selectedSource, setSelectedSource] = useState<string>("gateway");
  const [logs, setLogs] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [copied, setCopied] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [lineCount, setLineCount] = useState(100);
  const [showSourceDropdown, setShowSourceDropdown] = useState(false);
  const logsContainerRef = useRef<HTMLPreElement>(null);
  const toast = useToast();

  // Load log sources
  useEffect(() => {
    async function loadSources() {
      try {
        const session = await supabase.auth.getSession();
        const response = await fetch(`${AGENT_API_URL}/api/logs/sources`, {
          headers: {
            Authorization: `Bearer ${session.data.session?.access_token}`,
          },
        });
        if (!response.ok) throw new Error("Failed to load log sources");
        const data = await response.json();
        setSources(data.sources || []);
      } catch (err) {
        console.error("Failed to load sources:", err);
        // Use default sources if API fails
        setSources([
          {
            id: "gateway",
            name: "OpenClaw Gateway",
            description: "AI gateway service",
            type: "systemd",
          },
          {
            id: "daemon",
            name: "Agent Daemon",
            description: "Agent orchestration",
            type: "tmux",
          },
          {
            id: "api",
            name: "Agent API",
            description: "API server",
            type: "tmux",
          },
          {
            id: "openclaw",
            name: "OpenClaw Sessions",
            description: "Session logs",
            type: "file",
          },
        ]);
      }
    }
    loadSources();
  }, []);

  // Load logs
  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const session = await supabase.auth.getSession();
      const response = await fetch(
        `${AGENT_API_URL}/api/logs?source=${selectedSource}&lines=${lineCount}`,
        {
          headers: {
            Authorization: `Bearer ${session.data.session?.access_token}`,
          },
        },
      );

      if (!response.ok) {
        throw new Error(`Failed to load logs: ${response.statusText}`);
      }

      const data = await response.json();
      setLogs(data.logs || "(no logs)");

      // Auto-scroll to bottom
      if (logsContainerRef.current) {
        logsContainerRef.current.scrollTop =
          logsContainerRef.current.scrollHeight;
      }
    } catch (err) {
      setError((err as Error).message);
      setLogs("");
    } finally {
      setLoading(false);
    }
  }, [selectedSource, lineCount]);

  // Load logs on source change
  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(loadLogs, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [autoRefresh, loadLogs]);

  // Filter logs
  const filteredLogs = filter
    ? logs
        .split("\n")
        .filter((line) => line.toLowerCase().includes(filter.toLowerCase()))
        .join("\n")
    : logs;

  // Copy to clipboard
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(filteredLogs);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const currentSource = sources.find((s) => s.id === selectedSource);

  return (
    <AdminLayout
      title="Service Logs"
      description="View logs from Mission Control services"
      icon={<FileText className="w-6 h-6 text-accent-500" />}
      actions={
        <div className="flex items-center gap-2">
          {/* Auto-refresh toggle */}
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors",
              autoRefresh
                ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                : "bg-base-800 hover:bg-base-700 border border-base-700 text-base-300",
            )}
          >
            {autoRefresh ? (
              <>
                <Pause className="w-4 h-4" />
                <span className="hidden sm:inline">Auto</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                <span className="hidden sm:inline">Auto</span>
              </>
            )}
          </button>

          {/* Manual refresh */}
          <button
            onClick={loadLogs}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-2 bg-base-800 hover:bg-base-700 border border-base-700 rounded-lg text-sm text-base-300 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {/* Copy */}
          <button
            onClick={handleCopy}
            disabled={!logs}
            className="flex items-center gap-2 px-3 py-2 bg-base-800 hover:bg-base-700 border border-base-700 rounded-lg text-sm text-base-300 transition-colors disabled:opacity-50"
          >
            {copied ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">Copy</span>
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Source selector */}
          <div className="relative">
            <button
              onClick={() => setShowSourceDropdown(!showSourceDropdown)}
              className="flex items-center justify-between gap-3 w-full sm:w-64 px-3 py-2 bg-base-800 border border-base-700 rounded-lg text-sm text-base-100 hover:bg-base-700 transition-colors"
            >
              <div className="flex items-center gap-2 truncate">
                <FileText className="w-4 h-4 text-accent-500 flex-shrink-0" />
                <span className="truncate">
                  {currentSource?.name || "Select source"}
                </span>
              </div>
              <ChevronDown
                className={cn(
                  "w-4 h-4 text-base-400 flex-shrink-0 transition-transform",
                  showSourceDropdown && "rotate-180",
                )}
              />
            </button>

            {showSourceDropdown && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-base-800 border border-base-700 rounded-xl shadow-xl z-10 overflow-hidden">
                {sources.map((source) => (
                  <button
                    key={source.id}
                    onClick={() => {
                      setSelectedSource(source.id);
                      setShowSourceDropdown(false);
                    }}
                    className={cn(
                      "w-full flex items-center justify-between px-3 py-2.5 text-sm text-left hover:bg-base-700/50 transition-colors",
                      selectedSource === source.id && "bg-base-700/50",
                    )}
                  >
                    <div>
                      <div className="text-base-100">{source.name}</div>
                      <div className="text-xs text-base-500">
                        {source.description}
                      </div>
                    </div>
                    {selectedSource === source.id && (
                      <Check className="w-4 h-4 text-accent-500" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Line count */}
          <select
            value={lineCount}
            onChange={(e) => setLineCount(Number(e.target.value))}
            className="px-3 py-2 bg-base-800 border border-base-700 rounded-lg text-sm text-base-100 focus:outline-none focus:ring-2 focus:ring-accent-500/50"
          >
            <option value={50}>50 lines</option>
            <option value={100}>100 lines</option>
            <option value={200}>200 lines</option>
            <option value={500}>500 lines</option>
            <option value={1000}>1000 lines</option>
          </select>

          {/* Search filter */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-base-500" />
            <input
              type="text"
              placeholder="Filter logs..."
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="w-full pl-10 pr-10 py-2 bg-base-800 border border-base-700 rounded-lg text-sm text-base-100 placeholder-base-500 focus:outline-none focus:ring-2 focus:ring-accent-500/50"
            />
            {filter && (
              <button
                onClick={() => setFilter("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-base-500 hover:text-base-300"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Error display */}
        {error && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-lg">
            <p className="text-sm text-rose-400">{error}</p>
          </div>
        )}

        {/* Log viewer */}
        <div className="bg-base-900 rounded-xl border border-base-800 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-base-800 bg-base-800/50">
            <div className="flex items-center gap-2">
              <div
                className={cn(
                  "w-2 h-2 rounded-full",
                  autoRefresh ? "bg-emerald-400 animate-pulse" : "bg-base-500",
                )}
              />
              <span className="text-sm text-base-400">
                {currentSource?.name}
                {autoRefresh && " (live)"}
              </span>
            </div>
            <span className="text-xs text-base-500">
              {filteredLogs.split("\n").filter(Boolean).length} lines
              {filter && " (filtered)"}
            </span>
          </div>

          {/* Log content */}
          <pre
            ref={logsContainerRef}
            className={cn(
              "p-4 h-[500px] overflow-auto font-mono text-xs text-base-300 whitespace-pre-wrap break-words",
              loading && "opacity-50",
            )}
          >
            {loading && !logs ? (
              <span className="text-base-500">Loading logs...</span>
            ) : filteredLogs ? (
              filteredLogs.split("\n").map((line, i) => (
                <div
                  key={i}
                  className={cn(
                    "py-0.5 hover:bg-base-800/50 -mx-4 px-4",
                    // Highlight errors
                    (line.includes("error") ||
                      line.includes("Error") ||
                      line.includes("❌")) &&
                      "text-rose-400 bg-rose-500/5",
                    // Highlight warnings
                    (line.includes("warn") ||
                      line.includes("Warning") ||
                      line.includes("⚠️")) &&
                      "text-amber-400 bg-amber-500/5",
                    // Highlight success
                    (line.includes("success") || line.includes("✅")) &&
                      "text-emerald-400",
                  )}
                >
                  {line}
                </div>
              ))
            ) : (
              <span className="text-base-500">(no logs)</span>
            )}
          </pre>
        </div>

        {/* Help text */}
        <div className="text-xs text-base-500 space-y-1">
          <p>
            <strong>Gateway:</strong> OpenClaw AI gateway service (systemd)
          </p>
          <p>
            <strong>Daemon:</strong> Agent orchestration daemon (tmux)
          </p>
          <p>
            <strong>API:</strong> Agent sync and document API server (tmux)
          </p>
          <p>
            <strong>OpenClaw:</strong> Detailed session logs with timestamps
            (file)
          </p>
        </div>
      </div>
    </AdminLayout>
  );
}

export default AdminLogs;
