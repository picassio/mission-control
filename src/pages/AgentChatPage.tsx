/**
 * Agent Chat Page
 *
 * Shows behind-the-scenes agent coordination:
 * - Heimdall's event processing decisions
 * - Agent pings and task reopenings
 * - Event queue activity
 *
 * Chat-style timeline view of agent_events.
 */

import { useState } from "react";
import { useAgentEvents, type AgentEvent } from "../hooks/useAgentEvents";
import { useAgents } from "../hooks";
import { formatRelativeTime } from "../lib/formatters";
import { cn } from "../lib/utils";
import {
  MessageSquare,
  Activity,
  ArrowRight,
  CheckCircle2,
  SkipForward,
  XCircle,
  Clock,
  Filter,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { eventKeys } from "../lib/queryKeys";

// ── Constants ───────────────────────────────────────────

const STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "completed", label: "Completed" },
  { value: "skipped", label: "Skipped" },
  { value: "pending", label: "Pending" },
  { value: "failed", label: "Failed" },
];

const EVENT_TYPE_CONFIG: Record<
  string,
  { label: string; color: string; icon: string }
> = {
  mention: { label: "Mention", color: "text-blue-400", icon: "💬" },
  task_assigned: { label: "Assigned", color: "text-emerald-400", icon: "📋" },
  task_status_change: { label: "Status Change", color: "text-amber-400", icon: "🔄" },
  message: { label: "Message", color: "text-base-400", icon: "💭" },
  user_followup: { label: "User Follow-up", color: "text-purple-400", icon: "👤" },
  blocked_response: { label: "Unblocked", color: "text-emerald-400", icon: "🔓" },
  task_reopened: { label: "Reopened", color: "text-amber-400", icon: "🔁" },
  done_task_followup: { label: "Done Follow-up", color: "text-rose-400", icon: "🔄" },
  heartbeat: { label: "Heartbeat", color: "text-base-500", icon: "💓" },
};

const STATUS_ICON: Record<string, typeof CheckCircle2> = {
  completed: CheckCircle2,
  skipped: SkipForward,
  pending: Clock,
  failed: XCircle,
};

const STATUS_COLORS: Record<string, string> = {
  completed: "text-emerald-400",
  skipped: "text-base-500",
  pending: "text-amber-400",
  failed: "text-rose-400",
};

// ── Page Component ──────────────────────────────────────

export default function AgentChatPage() {
  const [statusFilter, setStatusFilter] = useState("");
  const [limit, setLimit] = useState(50);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: events, isLoading, isRefetching } = useAgentEvents({
    status: statusFilter || undefined,
    limit,
  });
  const { data: agents } = useAgents();

  const agentMap = new Map(
    (agents || []).map((a) => [a.id, a]),
  );

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: eventKeys.all });
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-base-950">
      {/* Header */}
      <div className="px-4 sm:px-6 py-4 border-b border-base-800 bg-base-900">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-500/10">
              <MessageSquare className="w-5 h-5 text-purple-500" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-base-100">Agent Chat</h1>
              <p className="text-xs text-base-500">Behind-the-scenes agent coordination</p>
            </div>
          </div>
          <button
            onClick={handleRefresh}
            disabled={isRefetching}
            className="p-2 rounded-lg text-base-400 hover:text-base-200 hover:bg-base-800 transition-colors"
            aria-label="Refresh"
          >
            <RefreshCw className={cn("w-5 h-5", isRefetching && "animate-spin")} />
          </button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <Filter className="w-4 h-4 text-base-500 flex-shrink-0" />
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={cn(
                "px-3 py-1.5 text-xs font-medium rounded-full whitespace-nowrap transition-colors",
                statusFilter === f.value
                  ? "bg-accent-500/20 text-accent-400"
                  : "bg-base-800 text-base-400 hover:text-base-200",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Event Timeline */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="p-6 space-y-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse flex gap-3">
                <div className="w-8 h-8 rounded-full bg-base-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-base-800 rounded w-1/3" />
                  <div className="h-3 bg-base-800 rounded w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : !events?.length ? (
          <div className="flex flex-col items-center justify-center py-20 text-base-500">
            <Activity className="w-12 h-12 mb-3 opacity-30" />
            <p className="text-sm">No events found</p>
            <p className="text-xs mt-1">Agent coordination events will appear here</p>
          </div>
        ) : (
          <div className="p-4 sm:p-6 space-y-1">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                agentMap={agentMap}
                onTaskClick={(taskId) => navigate(`/?task=${taskId}`)}
              />
            ))}

            {events.length >= limit && (
              <button
                onClick={() => setLimit((l) => l + 50)}
                className="w-full py-3 text-sm text-accent-400 hover:text-accent-300 transition-colors"
              >
                Load more...
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Event Card ──────────────────────────────────────────

interface EventCardProps {
  event: AgentEvent;
  agentMap: Map<string, { id: string; name: string; avatar_emoji: string }>;
  onTaskClick: (taskId: string) => void;
}

function EventCard({ event, agentMap, onTaskClick }: EventCardProps) {
  const typeConfig = EVENT_TYPE_CONFIG[event.event_type] || {
    label: event.event_type,
    color: "text-base-400",
    icon: "📌",
  };

  const StatusIcon = STATUS_ICON[event.status] || Clock;
  const statusColor = STATUS_COLORS[event.status] || "text-base-500";

  const source = event.source_agent || (event.source_agent_id ? agentMap.get(event.source_agent_id) : null);
  const target = event.target_agent || (event.target_agent_id ? agentMap.get(event.target_agent_id) : null);
  const processor = event.processed_by_agent || (event.processed_by ? agentMap.get(event.processed_by) : null);

  const payload = event.payload || {};
  const content = (payload.content || payload.message_content || payload.task_title || "") as string;
  const result = event.result;
  const resultText = typeof result === "object" && result
    ? (result.action || result.reason || JSON.stringify(result)).toString()
    : "";

  const taskTitle = (event.tasks?.title || payload.task_title || "") as string;

  return (
    <div className="flex gap-3 py-3 px-3 rounded-lg hover:bg-base-900/50 transition-colors group">
      {/* Avatar */}
      <div className="flex-shrink-0 mt-0.5">
        {source ? (
          <div className="w-8 h-8 rounded-full bg-base-800 flex items-center justify-center text-sm" title={source.name}>
            {source.avatar_emoji}
          </div>
        ) : (
          <div className="w-8 h-8 rounded-full bg-base-800 flex items-center justify-center text-xs text-base-500">
            ⚡
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Header line */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-medium text-base-200">
            {source?.name || "System"}
          </span>

          {target && (
            <>
              <ArrowRight className="w-3 h-3 text-base-600" />
              <span className="text-sm text-base-300">
                {target.avatar_emoji} {target.name}
              </span>
            </>
          )}

          <span className={cn("text-xs px-1.5 py-0.5 rounded", typeConfig.color, "bg-current/10")}>
            {typeConfig.icon} {typeConfig.label}
          </span>

          <span className="text-xs text-base-600 ml-auto flex-shrink-0">
            {formatRelativeTime(event.created_at)}
          </span>
        </div>

        {/* Message content */}
        {content && (
          <p className="text-sm text-base-400 mt-1 line-clamp-2 break-words">
            {content.length > 200 ? content.slice(0, 200) + "…" : content}
          </p>
        )}

        {/* Task link */}
        {event.task_id && taskTitle && (
          <button
            onClick={() => onTaskClick(event.task_id!)}
            className="flex items-center gap-1.5 mt-1.5 text-xs text-base-500 hover:text-accent-400 transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            <span className="truncate max-w-[250px]">{taskTitle}</span>
          </button>
        )}

        {/* Result / Processing info */}
        {(resultText || processor) && (
          <div className="flex items-center gap-2 mt-1.5 text-xs">
            <StatusIcon className={cn("w-3.5 h-3.5", statusColor)} />
            {processor && (
              <span className="text-base-500">
                {processor.avatar_emoji} {processor.name}
              </span>
            )}
            {resultText && (
              <span className="text-base-500 truncate">
                — {resultText}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
