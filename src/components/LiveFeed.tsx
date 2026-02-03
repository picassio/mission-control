/**
 * LiveFeed component - Real-time activity stream
 * Uses TimeFlow-inspired design system
 */

import { useState } from "react";
import { useLiveFeed, useAgents } from "../hooks";
import { formatTime } from "../lib/utils";
import { cn } from "../lib/utils";
import { 
  FileText, 
  CheckCircle2, 
  Pencil, 
  UserCheck, 
  MessageSquare, 
  FileEdit,
  Heart,
  RefreshCw,
  AtSign,
  Key,
  LogOut,
  Activity,
  Zap,
  Clock,
  ChevronDown,
  ChevronUp
} from "lucide-react";

// Activity type icons with Lucide
const ACTIVITY_ICONS: Record<string, React.ReactNode> = {
  task_created: <FileText className="w-4 h-4" />,
  task_completed: <CheckCircle2 className="w-4 h-4" />,
  task_updated: <Pencil className="w-4 h-4" />,
  task_assigned: <UserCheck className="w-4 h-4" />,
  message_sent: <MessageSquare className="w-4 h-4" />,
  document_created: <FileText className="w-4 h-4" />,
  document_updated: <FileEdit className="w-4 h-4" />,
  agent_heartbeat: <Heart className="w-4 h-4" />,
  agent_status_changed: <RefreshCw className="w-4 h-4" />,
  mention: <AtSign className="w-4 h-4" />,
  user_login: <Key className="w-4 h-4" />,
  user_logout: <LogOut className="w-4 h-4" />,
};

const FEED_LIMIT = 50; // Fetch more, paginate display
const FEED_PAGE_SIZE = 15; // Show 15 at a time
const FEED_PAGINATION_THRESHOLD = 20; // Show pagination if > 20 items
const MAX_VISIBLE_FILTERS = 6;

export function LiveFeed() {
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(FEED_PAGE_SIZE);

  const { feed, loading } = useLiveFeed(FEED_LIMIT);
  const { data: agents } = useAgents();

  const agentFilters = ["All", ...(agents?.map((a) => a.name) || [])];

  const filteredFeed =
    selectedAgent && selectedAgent !== "All"
      ? feed.filter((a) => a.actor?.name === selectedAgent)
      : feed;

  // Pagination
  const needsPagination = filteredFeed.length > FEED_PAGINATION_THRESHOLD;
  const visibleFeed = needsPagination ? filteredFeed.slice(0, visibleCount) : filteredFeed;
  const hiddenCount = filteredFeed.length - visibleCount;
  const hasMore = needsPagination && visibleCount < filteredFeed.length;
  const isExpanded = visibleCount >= filteredFeed.length;

  return (
    <div
      className="bg-base-900 flex flex-col h-full border-l border-base-800 relative"
      style={{ width: "var(--spacing-feed-width)" }}
    >
      {/* Header */}
      <FeedHeader
        count={filteredFeed.length}
        agentFilters={agentFilters}
        selectedAgent={selectedAgent}
        onAgentSelect={(agent) => {
          setSelectedAgent(agent);
          setVisibleCount(FEED_PAGE_SIZE); // Reset pagination on filter change
        }}
      />

      {/* Feed Items */}
      <div className="flex-1 overflow-y-auto p-4 space-y-1">
        {loading ? (
          <LoadingFeed />
        ) : filteredFeed.length === 0 ? (
          <div className="text-center py-12 px-4">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-base-800 flex items-center justify-center">
              <Activity className="w-6 h-6 text-base-500" />
            </div>
            <div className="text-sm font-semibold text-base-300 mb-1">
              No Activity
            </div>
            <div className="text-xs text-base-500">
              Waiting for updates...
            </div>
          </div>
        ) : (
          <>
            {visibleFeed.map((activity, index) => (
              <div
                key={activity.id}
                className="animate-fade-in opacity-0"
                style={{
                  animationDelay: `${index * 0.02}s`,
                  animationFillMode: "forwards",
                }}
              >
                <FeedItem activity={activity} />
              </div>
            ))}
            
            {/* Load More / Show Less */}
            {needsPagination && (
              <div className="pt-3 space-y-2">
                {hasMore && (
                  <button
                    onClick={() => setVisibleCount(prev => Math.min(prev + FEED_PAGE_SIZE, filteredFeed.length))}
                    className={cn(
                      "w-full py-2 px-3 rounded-lg text-xs font-bold",
                      "flex items-center justify-center gap-2",
                      "bg-base-800/50 text-base-400 border border-dashed border-base-700",
                      "hover:bg-base-800 hover:text-base-200 hover:border-base-600",
                      "transition-all"
                    )}
                  >
                    <ChevronDown className="w-3 h-3" />
                    Load more ({hiddenCount})
                  </button>
                )}
                {isExpanded && filteredFeed.length > FEED_PAGE_SIZE && (
                  <button
                    onClick={() => setVisibleCount(FEED_PAGE_SIZE)}
                    className={cn(
                      "w-full py-1.5 px-3 rounded-lg text-xs font-medium",
                      "flex items-center justify-center gap-1",
                      "text-base-500 hover:text-base-300",
                      "transition-all"
                    )}
                  >
                    <ChevronUp className="w-3 h-3" />
                    Show less
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function LoadingFeed() {
  return (
    <>
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex gap-3 p-3 rounded-xl animate-pulse">
          <div className="w-8 h-8 bg-base-800 rounded-lg" />
          <div className="flex-1">
            <div className="h-4 bg-base-800 rounded w-3/4 mb-2" />
            <div className="h-3 bg-base-800 rounded w-1/4" />
          </div>
        </div>
      ))}
    </>
  );
}

interface FeedHeaderProps {
  count: number;
  agentFilters: string[];
  selectedAgent: string | null;
  onAgentSelect: (agent: string | null) => void;
}

function FeedHeader({
  count,
  agentFilters,
  selectedAgent,
  onAgentSelect,
}: FeedHeaderProps) {
  return (
    <div className="px-4 py-4 border-b border-base-800 bg-base-900">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-accent-500/10">
            <Zap className="w-4 h-4 text-accent-500" />
          </div>
          <h2 className="text-sm font-bold text-base-100 uppercase tracking-wider">
            Live Activity
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-bold text-base-400 bg-base-800 px-2.5 py-1 rounded-full">
            {count}
          </span>
        </div>
      </div>

      {/* Agent Filters */}
      <div className="flex flex-wrap gap-1.5">
        {agentFilters.slice(0, MAX_VISIBLE_FILTERS).map((name) => (
          <button
            key={name}
            onClick={() => onAgentSelect(name === "All" ? null : name)}
            className={`px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all ${
              selectedAgent === name || (name === "All" && !selectedAgent)
                ? "bg-accent-500 text-base-950 shadow-md shadow-accent-500/30"
                : "bg-base-800 text-base-400 hover:text-base-100 hover:bg-base-700"
            }`}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

interface FeedItemProps {
  activity: {
    id: string;
    type: string;
    message: string;
    timestamp: string;
    actor: {
      type: "agent" | "user";
      name: string;
      emoji?: string;
      avatar?: string | null;
    } | null;
    task: { id: string; title: string } | null;
  };
}

function FeedItem({ activity }: FeedItemProps) {
  const icon = ACTIVITY_ICONS[activity.type] || <Activity className="w-4 h-4" />;

  const formatMessage = () => {
    const msg = activity.message;
    const actorName = activity.actor?.name;

    if (actorName && msg.toLowerCase().includes(actorName.toLowerCase())) {
      const parts = msg.split(new RegExp(`(${actorName})`, "i"));
      return (
        <>
          {parts.map((part, i) =>
            part.toLowerCase() === actorName.toLowerCase() ? (
              <span key={i} className="font-bold text-accent-500">
                {part}
              </span>
            ) : (
              <span key={i} className="text-base-400">
                {part}
              </span>
            ),
          )}
        </>
      );
    }

    return <span className="text-base-400">{msg}</span>;
  };

  return (
    <div className="flex gap-3 p-3 rounded-xl hover:bg-base-800/50 transition-colors group cursor-default">
      {/* Icon / Avatar */}
      <div className="flex-shrink-0">
        {activity.actor?.emoji ? (
          <div className="w-8 h-8 rounded-lg bg-base-800 flex items-center justify-center text-lg border border-base-700">
            {activity.actor.emoji}
          </div>
        ) : (
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-blue-500/10 text-blue-400 border border-blue-500/20">
            {icon}
          </div>
        )}
      </div>
      
      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="text-[13px] leading-relaxed">
          {activity.task && (
            <span className="font-semibold text-base-100">
              {activity.task.title}{" "}
            </span>
          )}
          {formatMessage()}
        </p>
        <p className="text-[11px] font-medium text-base-500 mt-1.5 uppercase tracking-wider flex items-center gap-1">
          <Clock className="w-3 h-3" />
          {formatTime(new Date(activity.timestamp).getTime())}
        </p>
      </div>
    </div>
  );
}

export default LiveFeed;
