/**
 * Agent Chat Page
 *
 * Two tabs:
 * - Activity: Live activity feed (same data as desktop sidebar)
 * - Events: Heimdall's orchestration decisions
 *
 * Accessible on mobile via "Chat" in bottom nav.
 */

import { useState, useMemo, useCallback, memo } from "react";
import { useAgentEvents, type AgentEvent } from "../hooks/useAgentEvents";
import { useLiveFeed, useAgents } from "../hooks";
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
  ArrowLeft,
  Zap,
  FileText,
  Pencil,
  UserCheck,
  FileEdit,
  User,
  ChevronDown,
} from "lucide-react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { eventKeys, activityKeys } from "../lib/queryKeys";

// ── Activity Feed Config ────────────────────────────────

const ACTIVITY_CONFIG: Record<
  string,
  { icon: typeof Activity; color: string; label: string }
> = {
  comment: { icon: MessageSquare, color: "text-blue-400", label: "Comment" },
  task_created: { icon: FileText, color: "text-emerald-400", label: "Created" },
  task_completed: { icon: CheckCircle2, color: "text-emerald-400", label: "Done" },
  task_updated: { icon: Pencil, color: "text-amber-400", label: "Updated" },
  task_assigned: { icon: UserCheck, color: "text-purple-400", label: "Assigned" },
  document_created: { icon: FileEdit, color: "text-cyan-400", label: "Doc" },
  agent_status_changed: { icon: RefreshCw, color: "text-base-500", label: "Status" },
};

const TYPE_FILTERS = [
  { value: "", label: "All" },
  { value: "comment", label: "💬" },
  { value: "task_created", label: "📋" },
  { value: "task_completed", label: "✅" },
  { value: "task_updated", label: "✏️" },
  { value: "document_created", label: "📄" },
  { value: "agent_status_changed", label: "🔄" },
];

// ── Event Config ────────────────────────────────────────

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

const STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "completed", label: "Completed" },
  { value: "skipped", label: "Skipped" },
  { value: "pending", label: "Pending" },
  { value: "failed", label: "Failed" },
];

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

const FEED_LIMIT = 100;
const PAGE_SIZE = 25;
const MAX_MSG_LEN = 120;

// ── Page Component ──────────────────────────────────────

export default function AgentChatPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") === "events" ? "events" : "activity";

  const setTab = useCallback(
    (t: string) => {
      setSearchParams(t === "activity" ? {} : { tab: t }, { replace: true });
    },
    [setSearchParams],
  );

  const queryClient = useQueryClient();
  const handleRefresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: activityKeys.all });
    queryClient.invalidateQueries({ queryKey: eventKeys.all });
  }, [queryClient]);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-base-950">
      {/* Header */}
      <div className="px-4 sm:px-6 pt-4 pb-0 border-b border-base-800 bg-base-900">
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-xs text-base-500 hover:text-base-300 transition-colors mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Dashboard</span>
        </Link>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-500/10">
              <MessageSquare className="w-5 h-5 text-purple-500" />
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-base-100">Agent Chat</h1>
          </div>
          <button
            onClick={handleRefresh}
            className="p-2 rounded-lg text-base-400 hover:text-base-200 hover:bg-base-800 transition-colors"
            aria-label="Refresh"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1">
          <TabButton
            active={tab === "activity"}
            onClick={() => setTab("activity")}
            icon={<Zap className="w-3.5 h-3.5" />}
            label="Activity"
          />
          <TabButton
            active={tab === "events"}
            onClick={() => setTab("events")}
            icon={<Activity className="w-3.5 h-3.5" />}
            label="Events"
          />
        </div>
      </div>

      {/* Tab Content */}
      {tab === "activity" ? <ActivityTab /> : <EventsTab />}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px",
        active
          ? "border-accent-500 text-accent-400"
          : "border-transparent text-base-500 hover:text-base-300",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

// ── Activity Tab ────────────────────────────────────────

function ActivityTab() {
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const navigate = useNavigate();

  const { feed, loading } = useLiveFeed(FEED_LIMIT);
  const { data: agents } = useAgents();

  const filtered = useMemo(() => {
    let result = feed;
    if (selectedAgent) {
      result = result.filter((a) => a.actor?.name === selectedAgent);
    }
    if (selectedType) {
      result = result.filter((a) => a.type === selectedType);
    }
    return result;
  }, [feed, selectedAgent, selectedType]);

  const visible = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  return (
    <>
      {/* Filters */}
      <div className="px-4 py-3 border-b border-base-800 space-y-2">
        {/* Type filters */}
        <div className="flex items-center gap-1">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setSelectedType(f.value === selectedType ? "" : f.value)}
              className={cn(
                "px-2 py-1 text-xs rounded-md transition-colors",
                selectedType === f.value
                  ? "bg-accent-500/20 text-accent-400"
                  : "text-base-500 hover:text-base-300 hover:bg-base-800",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Agent filters */}
        <div className="flex flex-wrap gap-1">
          <AgentPill
            name="All"
            emoji={null}
            isSelected={!selectedAgent}
            onClick={() => {
              setSelectedAgent(null);
              setVisibleCount(PAGE_SIZE);
            }}
          />
          {(agents || []).map((agent) => (
            <AgentPill
              key={agent.id}
              name={agent.name}
              emoji={agent.avatar_emoji}
              isSelected={selectedAgent === agent.name}
              onClick={() => {
                setSelectedAgent(selectedAgent === agent.name ? null : agent.name);
                setVisibleCount(PAGE_SIZE);
              }}
            />
          ))}
        </div>
      </div>

      {/* Feed */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <LoadingSkeleton count={6} />
        ) : filtered.length === 0 ? (
          <EmptyState icon={Zap} message="No activity" hint="Try changing filters" />
        ) : (
          <div className="p-3 space-y-0.5">
            {visible.map((item) => (
              <ActivityItem
                key={item.id}
                activity={item}
                onTaskClick={(id) => navigate(`/?task=${id}`)}
              />
            ))}
            {hasMore && (
              <LoadMoreButton
                remaining={filtered.length - visibleCount}
                onClick={() => setVisibleCount((p) => p + PAGE_SIZE)}
              />
            )}
          </div>
        )}
      </div>
    </>
  );
}

// ── Events Tab ──────────────────────────────────────────

function EventsTab() {
  const [statusFilter, setStatusFilter] = useState("");
  const [limit, setLimit] = useState(50);
  const navigate = useNavigate();

  const { data: events, isLoading } = useAgentEvents({
    status: statusFilter || undefined,
    limit,
  });
  const { data: agents } = useAgents();

  const agentMap = useMemo(
    () => new Map((agents || []).map((a) => [a.id, a])),
    [agents],
  );

  return (
    <>
      {/* Filters */}
      <div className="px-4 py-3 border-b border-base-800">
        <div className="flex items-center gap-2 overflow-x-auto">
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

      {/* Events */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <LoadingSkeleton count={8} />
        ) : !events?.length ? (
          <EmptyState icon={Activity} message="No events" hint="Agent events will appear here" />
        ) : (
          <div className="p-3 sm:p-4 space-y-1">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                agentMap={agentMap}
                onTaskClick={(id) => navigate(`/?task=${id}`)}
              />
            ))}
            {events.length >= limit && (
              <LoadMoreButton
                remaining={null}
                onClick={() => setLimit((l) => l + 50)}
              />
            )}
          </div>
        )}
      </div>
    </>
  );
}

// ── Shared Components ───────────────────────────────────

const AgentPill = memo(function AgentPill({
  name,
  emoji,
  isSelected,
  onClick,
}: {
  name: string;
  emoji: string | null;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded-md transition-all",
        isSelected
          ? "bg-accent-500 text-base-950 shadow-sm shadow-accent-500/20"
          : "bg-base-800 text-base-400 hover:text-base-200 hover:bg-base-700",
      )}
    >
      {emoji && <span className="text-xs">{emoji}</span>}
      {name === "All" && <User className="w-3 h-3" />}
      <span>{name}</span>
    </button>
  );
});

// ── Activity Item ───────────────────────────────────────

interface FeedActivity {
  id: string;
  type: string;
  message: string;
  timestamp: string;
  actor: { type: "agent" | "user"; name: string; emoji?: string } | null;
  task: { id: string; title: string } | null;
}

const ActivityItem = memo(function ActivityItem({
  activity,
  onTaskClick,
}: {
  activity: FeedActivity;
  onTaskClick: (taskId: string) => void;
}) {
  const config = ACTIVITY_CONFIG[activity.type] || {
    icon: Activity,
    color: "text-base-500",
    label: activity.type,
  };
  const Icon = config.icon;

  const message = useMemo(() => {
    const msg = activity.message;
    if (msg.length <= MAX_MSG_LEN) return msg;
    return msg.slice(0, MAX_MSG_LEN).trimEnd() + "…";
  }, [activity.message]);

  return (
    <div className="flex gap-2.5 px-2 py-2 rounded-lg hover:bg-base-800/40 transition-colors">
      {/* Avatar */}
      <div className="flex-shrink-0 mt-0.5">
        {activity.actor?.emoji ? (
          <div className="w-7 h-7 rounded-lg bg-base-800 flex items-center justify-center text-sm border border-base-700/50">
            {activity.actor.emoji}
          </div>
        ) : (
          <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center bg-base-800 border border-base-700/50", config.color)}>
            <Icon className="w-3.5 h-3.5" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          {activity.actor && (
            <span className="text-xs font-semibold text-base-200 truncate">
              {activity.actor.name}
            </span>
          )}
          <span className={cn("text-[9px] font-bold uppercase tracking-wider flex-shrink-0", config.color)}>
            {config.label}
          </span>
        </div>

        {activity.task && (
          <button
            onClick={() => onTaskClick(activity.task!.id)}
            className="text-[11px] font-medium text-base-300 hover:text-accent-400 truncate mt-0.5 block max-w-full text-left transition-colors"
          >
            {activity.task.title}
          </button>
        )}

        <p className="text-[11px] text-base-500 mt-0.5 leading-snug line-clamp-2 break-words">
          {message}
        </p>

        <p className="text-[10px] text-base-600 mt-1 flex items-center gap-1">
          <Clock className="w-2.5 h-2.5" />
          {formatRelativeTime(activity.timestamp)}
        </p>
      </div>
    </div>
  );
});

// ── Event Card ──────────────────────────────────────────

function EventCard({
  event,
  agentMap,
  onTaskClick,
}: {
  event: AgentEvent;
  agentMap: Map<string, { id: string; name: string; avatar_emoji: string }>;
  onTaskClick: (taskId: string) => void;
}) {
  const typeConfig = EVENT_TYPE_CONFIG[event.event_type] || {
    label: event.event_type, color: "text-base-400", icon: "📌",
  };

  const StatusIcon = STATUS_ICON[event.status] || Clock;
  const statusColor = STATUS_COLORS[event.status] || "text-base-500";

  const source = event.source_agent || (event.source_agent_id ? agentMap.get(event.source_agent_id) : null);
  const target = event.target_agent || (event.target_agent_id ? agentMap.get(event.target_agent_id) : null);
  const processor = event.processed_by_agent || (event.processed_by ? agentMap.get(event.processed_by) : null);

  const payload = event.payload || {};
  const content = (payload.content || payload.message_content || payload.task_title || "") as string;
  const result = event.result;
  const resultText =
    typeof result === "object" && result
      ? (result.action || result.reason || JSON.stringify(result)).toString()
      : "";

  const taskTitle = (event.tasks?.title || payload.task_title || "") as string;

  return (
    <div className="flex gap-3 py-3 px-3 rounded-lg hover:bg-base-900/50 transition-colors">
      {/* Avatar */}
      <div className="flex-shrink-0 mt-0.5">
        <div className="w-8 h-8 rounded-full bg-base-800 flex items-center justify-center text-sm" title={source?.name || "System"}>
          {source?.avatar_emoji || "⚡"}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Header */}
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

        {content && (
          <p className="text-sm text-base-400 mt-1 line-clamp-2 break-words">
            {content.length > 200 ? content.slice(0, 200) + "…" : content}
          </p>
        )}

        {event.task_id && taskTitle && (
          <button
            onClick={() => onTaskClick(event.task_id!)}
            className="flex items-center gap-1.5 mt-1.5 text-xs text-base-500 hover:text-accent-400 transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            <span className="truncate max-w-[250px]">{taskTitle}</span>
          </button>
        )}

        {(resultText || processor) && (
          <div className="flex items-center gap-2 mt-1.5 text-xs">
            <StatusIcon className={cn("w-3.5 h-3.5", statusColor)} />
            {processor && (
              <span className="text-base-500">
                {processor.avatar_emoji} {processor.name}
              </span>
            )}
            {resultText && (
              <span className="text-base-500 truncate">— {resultText}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Utility Components ──────────────────────────────────

function LoadMoreButton({
  remaining,
  onClick,
}: {
  remaining: number | null;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full py-2.5 mt-2 text-xs text-base-500 hover:text-base-300 transition-colors flex items-center justify-center gap-1"
    >
      <ChevronDown className="w-3 h-3" />
      {remaining !== null ? `${remaining} more` : "Load more"}
    </button>
  );
}

function EmptyState({
  icon: Icon,
  message,
  hint,
}: {
  icon: typeof Activity;
  message: string;
  hint: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      <div className="w-12 h-12 mb-3 rounded-xl bg-base-800 flex items-center justify-center">
        <Icon className="w-5 h-5 text-base-500" />
      </div>
      <p className="text-xs font-medium text-base-400">{message}</p>
      <p className="text-[10px] text-base-500 mt-1">{hint}</p>
    </div>
  );
}

function LoadingSkeleton({ count }: { count: number }) {
  return (
    <div className="p-3 space-y-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex gap-2.5 px-2 py-2 animate-pulse">
          <div className="w-7 h-7 bg-base-800 rounded-lg flex-shrink-0" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3 bg-base-800 rounded w-2/5" />
            <div className="h-2.5 bg-base-800 rounded w-4/5" />
            <div className="h-2.5 bg-base-800 rounded w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
