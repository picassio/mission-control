import { useState } from "react";
import { useLiveFeed, useAgents } from "../hooks";
import { formatTime } from "../lib/utils";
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
  Loader2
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
      <div className="flex-1 overflow-y-auto p-4 space-y-1">
        {loading ? (
          <LoadingFeed />
        ) : filteredFeed.length === 0 ? (
          <div className="text-center py-12 px-4">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[--color-bg-muted] flex items-center justify-center">
              <Activity className="w-6 h-6 text-[--color-text-muted]" />
            </div>
            <div className="text-sm font-semibold text-[--color-text-secondary] mb-1">
              No Activity
            </div>
            <div className="text-xs text-[--color-text-muted]">
              Waiting for updates...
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
        <div key={i} className="flex gap-3 p-3 rounded-xl animate-pulse">
          <div className="w-8 h-8 bg-[--color-bg-muted] rounded-lg" />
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
    <div className="px-4 py-4 border-b border-[--color-border] bg-[--gradient-subtle]">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-[--color-accent-primary]" />
          <h2 className="text-sm font-bold text-[--color-text-primary] uppercase tracking-wider">
            Live Activity
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-[--color-accent-success] animate-pulse" />
          <span className="text-xs font-bold text-[--color-text-muted] bg-[--color-bg-muted] px-2.5 py-1 rounded-full">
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
                ? "bg-[--color-accent-primary] text-white shadow-md shadow-[--color-accent-primary]/30"
                : "bg-[--color-bg-muted] text-[--color-text-muted] hover:text-[--color-text-primary] hover:bg-[--color-bg-hover]"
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
              <span
                key={i}
                className="font-bold text-[--color-accent-primary]"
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
    <div className="flex gap-3 p-3 rounded-xl hover:bg-[--color-bg-hover] transition-colors group cursor-default">
      {/* Icon / Avatar */}
      <div className="flex-shrink-0">
        {activity.actor?.emoji ? (
          <div className="w-8 h-8 rounded-lg bg-[--color-bg-muted] flex items-center justify-center text-lg border border-[--color-border]">
            {activity.actor.emoji}
          </div>
        ) : (
          <div 
            className="w-8 h-8 rounded-lg flex items-center justify-center border border-[--color-border]"
            style={{
              backgroundColor: "var(--color-tag-blue-bg)",
              color: "var(--color-tag-blue-text)"
            }}
          >
            {icon}
          </div>
        )}
      </div>
      
      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="text-[13px] leading-relaxed">
          {activity.task && (
            <span className="font-semibold text-[--color-text-primary]">
              {activity.task.title}{" "}
            </span>
          )}
          {formatMessage()}
        </p>
        <p className="text-[11px] font-medium text-[--color-text-muted] mt-1.5 uppercase tracking-wider flex items-center gap-1">
          <Loader2 className="w-3 h-3" />
          {formatTime(new Date(activity.timestamp).getTime())}
        </p>
      </div>
    </div>
  );
}

export default LiveFeed;
