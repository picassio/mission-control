/**
 * LiveFeed component - Real-time activity stream
 *
 * Features:
 * - Agent filter with scrollable pills (all agents visible)
 * - Activity type filter tabs
 * - Compact comment display with truncation
 * - Color-coded activity types
 * - Proper icons for all activity types
 * - Load more pagination
 */

import { useState, useMemo, useCallback, memo } from "react";
import { useLiveFeed, useAgents } from "../hooks";
import { cn } from "../lib/utils";
import { formatRelativeTime } from "../lib/formatters";
import {
  FileText,
  CheckCircle2,
  Pencil,
  UserCheck,
  MessageSquare,
  FileEdit,
  RefreshCw,
  Activity,
  Zap,
  Clock,
  ChevronDown,
  ChevronUp,
  Filter,
  User,
} from "lucide-react";

// ── Config ──────────────────────────────────────────────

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

const FEED_LIMIT = 100;
const FEED_PAGE_SIZE = 20;
const MAX_MESSAGE_LENGTH = 120;

// ── Main Component ──────────────────────────────────────

export function LiveFeed() {
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState("");
  const [visibleCount, setVisibleCount] = useState(FEED_PAGE_SIZE);

  const { feed, loading } = useLiveFeed(FEED_LIMIT);
  const { data: agents } = useAgents();

  const filteredFeed = useMemo(() => {
    let result = feed;
    if (selectedAgent) {
      result = result.filter((a) => a.actor?.name === selectedAgent);
    }
    if (selectedType) {
      result = result.filter((a) => a.type === selectedType);
    }
    return result;
  }, [feed, selectedAgent, selectedType]);

  const visibleFeed = filteredFeed.slice(0, visibleCount);
  const hasMore = visibleCount < filteredFeed.length;

  const handleAgentSelect = useCallback((name: string | null) => {
    setSelectedAgent(name);
    setVisibleCount(FEED_PAGE_SIZE);
  }, []);

  const handleTypeSelect = useCallback((type: string) => {
    setSelectedType(type);
    setVisibleCount(FEED_PAGE_SIZE);
  }, []);

  return (
    <div
      className="bg-base-900 flex flex-col h-full border-l border-base-800"
      style={{ width: "var(--spacing-feed-width)" }}
    >
      {/* Header */}
      <FeedHeader
        count={filteredFeed.length}
        agents={agents || []}
        selectedAgent={selectedAgent}
        selectedType={selectedType}
        onAgentSelect={handleAgentSelect}
        onTypeSelect={handleTypeSelect}
      />

      {/* Feed Items */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <LoadingFeed />
        ) : filteredFeed.length === 0 ? (
          <EmptyFeed />
        ) : (
          <div className="p-3 space-y-0.5">
            {visibleFeed.map((activity) => (
              <FeedItem key={activity.id} activity={activity} />
            ))}

            {hasMore && (
              <button
                onClick={() =>
                  setVisibleCount((prev) =>
                    Math.min(prev + FEED_PAGE_SIZE, filteredFeed.length),
                  )
                }
                className="w-full py-2 mt-2 text-xs text-base-500 hover:text-base-300 transition-colors"
              >
                <ChevronDown className="w-3 h-3 inline mr-1" />
                {filteredFeed.length - visibleCount} more
              </button>
            )}

            {!hasMore && visibleCount > FEED_PAGE_SIZE && (
              <button
                onClick={() => setVisibleCount(FEED_PAGE_SIZE)}
                className="w-full py-2 mt-2 text-xs text-base-500 hover:text-base-300 transition-colors"
              >
                <ChevronUp className="w-3 h-3 inline mr-1" />
                Collapse
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Header ──────────────────────────────────────────────

interface FeedHeaderProps {
  count: number;
  agents: Array<{ id: string; name: string; avatar_emoji: string }>;
  selectedAgent: string | null;
  selectedType: string;
  onAgentSelect: (name: string | null) => void;
  onTypeSelect: (type: string) => void;
}

function FeedHeader({
  count,
  agents,
  selectedAgent,
  selectedType,
  onAgentSelect,
  onTypeSelect,
}: FeedHeaderProps) {
  const [showAllAgents, setShowAllAgents] = useState(false);

  return (
    <div className="px-3 py-3 border-b border-base-800 bg-base-900 space-y-2.5">
      {/* Title Row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-accent-500/10">
            <Zap className="w-3.5 h-3.5 text-accent-500" />
          </div>
          <h2 className="text-xs font-bold text-base-100 uppercase tracking-wider">
            Live Feed
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[10px] font-bold text-base-500 tabular-nums">
            {count}
          </span>
        </div>
      </div>

      {/* Type Filters */}
      <div className="flex items-center gap-1">
        {TYPE_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => onTypeSelect(f.value === selectedType ? "" : f.value)}
            title={f.label}
            className={cn(
              "px-2 py-1 text-[10px] rounded-md transition-colors",
              selectedType === f.value
                ? "bg-accent-500/20 text-accent-400"
                : "text-base-500 hover:text-base-300 hover:bg-base-800",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Agent Filters */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 text-base-500">
            <Filter className="w-3 h-3" />
            <span className="text-[10px] font-medium uppercase">Agent</span>
          </div>
          {agents.length > 6 && (
            <button
              onClick={() => setShowAllAgents(!showAllAgents)}
              className="text-[10px] text-base-500 hover:text-base-300"
            >
              {showAllAgents ? "Less" : `All ${agents.length}`}
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          <AgentPill
            name="All"
            emoji={null}
            isSelected={!selectedAgent}
            onClick={() => onAgentSelect(null)}
          />
          {(showAllAgents ? agents : agents.slice(0, 8)).map((agent) => (
            <AgentPill
              key={agent.id}
              name={agent.name}
              emoji={agent.avatar_emoji}
              isSelected={selectedAgent === agent.name}
              onClick={() =>
                onAgentSelect(
                  selectedAgent === agent.name ? null : agent.name,
                )
              }
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Agent Pill ──────────────────────────────────────────

interface AgentPillProps {
  name: string;
  emoji: string | null;
  isSelected: boolean;
  onClick: () => void;
}

const AgentPill = memo(function AgentPill({
  name,
  emoji,
  isSelected,
  onClick,
}: AgentPillProps) {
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

// ── Feed Item ───────────────────────────────────────────

interface FeedActivity {
  id: string;
  type: string;
  message: string;
  timestamp: string;
  actor: {
    type: "agent" | "user";
    name: string;
    emoji?: string;
  } | null;
  task: { id: string; title: string } | null;
}

const FeedItem = memo(function FeedItem({
  activity,
}: {
  activity: FeedActivity;
}) {
  const config = ACTIVITY_CONFIG[activity.type] || {
    icon: Activity,
    color: "text-base-500",
    label: activity.type,
  };
  const Icon = config.icon;

  // Truncate long messages
  const message = useMemo(() => {
    const msg = activity.message;
    if (msg.length <= MAX_MESSAGE_LENGTH) return msg;
    return msg.slice(0, MAX_MESSAGE_LENGTH).trimEnd() + "…";
  }, [activity.message]);

  return (
    <div className="flex gap-2.5 px-2 py-2 rounded-lg hover:bg-base-800/40 transition-colors group">
      {/* Avatar / Icon */}
      <div className="flex-shrink-0 mt-0.5">
        {activity.actor?.emoji ? (
          <div className="w-7 h-7 rounded-lg bg-base-800 flex items-center justify-center text-sm border border-base-700/50">
            {activity.actor.emoji}
          </div>
        ) : (
          <div
            className={cn(
              "w-7 h-7 rounded-lg flex items-center justify-center bg-base-800 border border-base-700/50",
              config.color,
            )}
          >
            <Icon className="w-3.5 h-3.5" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Actor + type */}
        <div className="flex items-center gap-1.5">
          {activity.actor && (
            <span className="text-xs font-semibold text-base-200 truncate">
              {activity.actor.name}
            </span>
          )}
          <span
            className={cn(
              "text-[9px] font-bold uppercase tracking-wider flex-shrink-0",
              config.color,
            )}
          >
            {config.label}
          </span>
        </div>

        {/* Task title */}
        {activity.task && (
          <p className="text-[11px] font-medium text-base-300 truncate mt-0.5">
            {activity.task.title}
          </p>
        )}

        {/* Message — compact for comments, full for others */}
        <p className="text-[11px] text-base-500 mt-0.5 leading-snug line-clamp-2 break-words">
          {message}
        </p>

        {/* Time */}
        <p className="text-[10px] text-base-600 mt-1 flex items-center gap-1">
          <Clock className="w-2.5 h-2.5" />
          {formatRelativeTime(activity.timestamp)}
        </p>
      </div>
    </div>
  );
});

// ── Empty / Loading States ──────────────────────────────

function EmptyFeed() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      <div className="w-12 h-12 mb-3 rounded-xl bg-base-800 flex items-center justify-center">
        <Activity className="w-5 h-5 text-base-500" />
      </div>
      <p className="text-xs font-medium text-base-400">No activity</p>
      <p className="text-[10px] text-base-500 mt-1">Try changing filters</p>
    </div>
  );
}

function LoadingFeed() {
  return (
    <div className="p-3 space-y-2">
      {Array.from({ length: 5 }).map((_, i) => (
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

export default LiveFeed;
