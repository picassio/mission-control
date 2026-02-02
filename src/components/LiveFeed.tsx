import { useState } from "react";
import { useLiveFeed, useAgents } from "../hooks";
import { formatTime } from "../lib/utils";

// Activity type icons
const ACTIVITY_ICONS: Record<string, string> = {
  task_created: "📋",
  task_completed: "✅",
  task_updated: "📝",
  task_assigned: "👤",
  message_sent: "💬",
  document_created: "📄",
  document_updated: "📝",
  agent_heartbeat: "💓",
  agent_status_changed: "🔄",
  mention: "@",
  user_login: "🔑",
  user_logout: "👋",
};

const FEED_LIMIT = 30;
const MAX_VISIBLE_FILTERS = 6;

export function LiveFeed() {
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);

  const { feed, loading } = useLiveFeed(FEED_LIMIT);
  const { data: agents } = useAgents();

  const agentFilters = ["All", ...(agents?.map((a) => a.name) || [])];

  const filteredFeed =
    selectedAgent && selectedAgent !== "All"
      ? feed.filter((a) => a.actor?.name === selectedAgent)
      : feed;

  return (
    <div
      className="bg-[--color-bg-card] flex flex-col h-full border-l border-[--color-border] relative"
      style={{ width: "var(--spacing-feed-width)" }}
    >
      {/* Header */}
      <FeedHeader
        count={filteredFeed.length}
        agentFilters={agentFilters}
        selectedAgent={selectedAgent}
        onAgentSelect={setSelectedAgent}
      />

      {/* Feed Items */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading ? (
          <LoadingFeed />
        ) : filteredFeed.length === 0 ? (
          <div className="text-center py-12 px-4">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-[--color-bg-muted] flex items-center justify-center">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-[--color-text-muted]"
              >
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </div>
            <div className="mono text-xs text-[--color-text-muted] tracking-wide">
              NO ACTIVITY
            </div>
          </div>
        ) : (
          filteredFeed.map((activity, index) => (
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
          ))
        )}
      </div>
    </div>
  );
}

function LoadingFeed() {
  return (
    <>
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex gap-3 animate-pulse">
          <div className="w-5 h-5 bg-[--color-bg-muted] rounded" />
          <div className="flex-1">
            <div className="h-4 bg-[--color-bg-muted] rounded w-3/4 mb-2" />
            <div className="h-3 bg-[--color-bg-muted] rounded w-1/4" />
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
    <div className="px-4 py-3 border-b border-[--color-border]">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-[--color-text-primary]">
            Activity
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-[--color-accent-success] animate-pulse" />
          <span className="kanban-column-count">{count}</span>
        </div>
      </div>

      {/* Agent Filters */}
      <div className="flex flex-wrap gap-1.5">
        {agentFilters.slice(0, MAX_VISIBLE_FILTERS).map((name) => (
          <button
            key={name}
            onClick={() => onAgentSelect(name === "All" ? null : name)}
            className={`px-2 py-1 text-xs font-medium rounded-md transition-colors ${
              selectedAgent === name || (name === "All" && !selectedAgent)
                ? "bg-[--color-accent-primary] text-black"
                : "bg-[--color-bg-muted] text-[--color-text-muted] hover:bg-[--color-bg-hover]"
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
  const icon = ACTIVITY_ICONS[activity.type] || "•";

  const formatMessage = () => {
    const msg = activity.message;
    const actorName = activity.actor?.name;

    if (actorName && msg.toLowerCase().includes(actorName.toLowerCase())) {
      const parts = msg.split(new RegExp(`(${actorName})`, "i"));
      return (
        <>
          {parts.map((part, i) =>
            part.toLowerCase() === actorName.toLowerCase() ? (
              <span
                key={i}
                className="font-semibold text-[--color-accent-primary]"
              >
                {part}
              </span>
            ) : (
              <span key={i} className="text-[--color-text-secondary]">
                {part}
              </span>
            ),
          )}
        </>
      );
    }

    return <span className="text-[--color-text-secondary]">{msg}</span>;
  };

  return (
    <div className="feed-item">
      <div className="feed-icon">{icon}</div>
      <div className="flex-1 min-w-0">
        <p
          className="text-[13px] leading-relaxed"
          style={{ fontFamily: "var(--font-body)" }}
        >
          {activity.task && (
            <span className="font-semibold text-[--color-text-primary]">
              {activity.task.title}{" "}
            </span>
          )}
          {formatMessage()}
        </p>
        <p className="tactical-label text-[9px] mt-1 opacity-50">
          T+{formatTime(new Date(activity.timestamp).getTime())}
        </p>
      </div>
    </div>
  );
}
