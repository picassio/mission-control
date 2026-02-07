/**
 * Agent Internal Chat Tab
 *
 * Shows behind-the-scenes agent coordination:
 * - Daemon→agent pings with message content
 * - @mention triggers
 * - Task assignments, reopens, heartbeats
 *
 * NOT task comments — those are in TaskDetail.
 */

import { useState, useMemo, memo } from "react";
import {
  useAgentMessages,
  type AgentChatEntry,
} from "../hooks/useAgentMessages";
import { useAgents } from "../hooks";
import { formatRelativeTime } from "../lib/formatters";
import { cn } from "../lib/utils";
import {
  MessagesSquare,
  ExternalLink,
  User,
  ChevronDown,
  Activity,
  ArrowRight,
  Zap,
  Bell,
  Heart,
  AlertCircle,
  RotateCcw,
  UserPlus,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

const PAGE_SIZE = 30;

// ── Event Type Config ───────────────────────────────────

const CHAT_TYPE_CONFIG: Record<
  string,
  { label: string; icon: typeof Activity; color: string; emoji: string }
> = {
  agent_ping: {
    label: "Ping",
    icon: Zap,
    color: "text-accent-400",
    emoji: "🔔",
  },
  mention: {
    label: "Mention",
    icon: Bell,
    color: "text-blue-400",
    emoji: "💬",
  },
  subscriber_update: {
    label: "Update",
    icon: Bell,
    color: "text-cyan-400",
    emoji: "📢",
  },
  task_assigned: {
    label: "Assigned",
    icon: UserPlus,
    color: "text-emerald-400",
    emoji: "📋",
  },
  task_status_change: {
    label: "Status",
    icon: RotateCcw,
    color: "text-amber-400",
    emoji: "🔄",
  },
  task_reopened: {
    label: "Reopened",
    icon: AlertCircle,
    color: "text-amber-400",
    emoji: "🔁",
  },
  done_task_followup: {
    label: "Followup",
    icon: RotateCcw,
    color: "text-rose-400",
    emoji: "🔄",
  },
  heartbeat: {
    label: "Heartbeat",
    icon: Heart,
    color: "text-base-500",
    emoji: "💓",
  },
  user_followup: {
    label: "User",
    icon: User,
    color: "text-purple-400",
    emoji: "👤",
  },
  blocked_response: {
    label: "Unblocked",
    icon: Zap,
    color: "text-emerald-400",
    emoji: "🔓",
  },
  message: {
    label: "Message",
    icon: MessagesSquare,
    color: "text-base-400",
    emoji: "💭",
  },
};

// ── Shared Components ───────────────────────────────────

export const AgentPill = memo(function AgentPill({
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

export function LoadMoreButton({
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

export function EmptyState({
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

export function LoadingSkeleton({ count }: { count: number }) {
  return (
    <div className="p-3 space-y-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex gap-2.5 px-2 py-3 animate-pulse">
          <div className="w-8 h-8 bg-base-800 rounded-full flex-shrink-0" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3.5 bg-base-800 rounded w-1/3" />
            <div className="h-3 bg-base-800 rounded w-4/5" />
            <div className="h-3 bg-base-800 rounded w-2/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Messages Tab ────────────────────────────────────────

export default function MessagesTab() {
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const navigate = useNavigate();

  const { data: agents } = useAgents();
  const { data: entries, isLoading } = useAgentMessages({
    agentId: selectedAgent || undefined,
    limit,
  });

  return (
    <>
      {/* Agent filter */}
      <div className="px-4 py-3 border-b border-base-800">
        <div className="flex flex-wrap gap-1">
          <AgentPill
            name="All"
            emoji={null}
            isSelected={!selectedAgent}
            onClick={() => setSelectedAgent(null)}
          />
          {(agents || []).map((agent) => (
            <AgentPill
              key={agent.id}
              name={agent.name}
              emoji={agent.avatar_emoji}
              isSelected={selectedAgent === agent.id}
              onClick={() =>
                setSelectedAgent(selectedAgent === agent.id ? null : agent.id)
              }
            />
          ))}
        </div>
      </div>

      {/* Chat entries */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <LoadingSkeleton count={6} />
        ) : !entries?.length ? (
          <EmptyState
            icon={MessagesSquare}
            message="No internal activity"
            hint="Agent pings and triggers will appear here"
          />
        ) : (
          <div className="p-3 space-y-0.5">
            {entries.map((entry) => (
              <ChatEntry
                key={entry.id}
                entry={entry}
                onTaskClick={(id) => navigate(`/?task=${id}`)}
              />
            ))}
            {entries.length >= limit && (
              <LoadMoreButton
                remaining={null}
                onClick={() => setLimit((l) => l + PAGE_SIZE)}
              />
            )}
          </div>
        )}
      </div>
    </>
  );
}

// ── Chat Entry ──────────────────────────────────────────

/**
 * Extract a clean, human-readable summary for display.
 * The raw template stays in the DB for agents; the UI shows the gist.
 */
function extractMessage(entry: AgentChatEntry): string {
  const p = entry.payload || {};
  const raw = (p.message || p.content || p.message_content || "") as string;

  // For agent_ping events, summarize verbose templates
  if (entry.event_type === "agent_ping" && raw) {
    return summarizePing(raw, p);
  }

  // Status change
  if (p.new_status) {
    const old = p.old_status ? `${p.old_status} → ` : "";
    return `${old}${p.new_status}`;
  }

  // For other events, use result action/reason if available (Heimdall's decisions)
  if (!raw && entry.result) {
    const r = entry.result;
    if (r.action) return r.action as string;
    if (r.reason) return r.reason as string;
  }

  // Mention/message content — show as-is (usually short)
  if (raw) return raw;

  // Fallback to task title
  if (p.task_title) return p.task_title as string;

  return "";
}

/** Summarize verbose daemon ping templates into clean one-liners */
function summarizePing(
  raw: string,
  payload: Record<string, unknown>,
): string {
  const taskTitle = (payload.task_title as string) || "";

  // Heimdall trigger
  if (raw.includes("pending events")) return "New events to process";

  // Task assignment (STEP 1/2/3... template)
  const taskMatch = raw.match(/^TASK: "(.+?)"/);
  if (taskMatch) return `Assigned: "${taskMatch[1]}"`;

  // Review notification
  const reviewMatch = raw.match(/Task "(.+?)" is in review/);
  if (reviewMatch) return `Ready for review: "${reviewMatch[1]}"`;

  // Mention ping
  const mentionMatch = raw.match(
    /@mentioned in "(.+?)"/,
  );
  if (mentionMatch) return `Mentioned in "${mentionMatch[1]}"`;

  // Rework
  if (raw.includes("REWORK") || raw.includes("failed tests"))
    return "Task needs rework";

  // Scrum master
  if (raw.includes("SCRUM MASTER") || raw.includes("scrum master"))
    return "Scrum check-in";

  // Blocked response
  if (raw.includes("UNBLOCK")) return "Blocker resolved — continue work";

  // Reopened
  if (raw.includes("reopened")) return "Task reopened — check context";

  // Subscriber notification
  if (raw.includes("New message on"))
    return `New activity${taskTitle ? ` on "${taskTitle}"` : ""}`;

  // Short enough already — show as-is
  const MAX_DISPLAY = 100;
  if (raw.length <= MAX_DISPLAY) return raw;

  // Fallback: first line, trimmed
  const firstLine = raw.split("\n")[0].replace(/^[#*\s]+/, "").trim();
  return firstLine.length > MAX_DISPLAY
    ? firstLine.slice(0, MAX_DISPLAY - 1) + "…"
    : firstLine;
}

const ChatEntry = memo(function ChatEntry({
  entry,
  onTaskClick,
}: {
  entry: AgentChatEntry;
  onTaskClick: (id: string) => void;
}) {
  const config = CHAT_TYPE_CONFIG[entry.event_type] || {
    label: entry.event_type,
    icon: Activity,
    color: "text-base-500",
    emoji: "📌",
  };

  const source = entry.source_agent;
  const target = entry.target_agent;
  const task = entry.task;

  const message = useMemo(() => extractMessage(entry), [entry]);

  const MAX_CONTENT = 300;
  const [expanded, setExpanded] = useState(false);
  const isLong = message.length > MAX_CONTENT;
  const displayContent = expanded
    ? message
    : isLong
      ? message.slice(0, MAX_CONTENT).trimEnd() + "…"
      : message;

  // Determine who is "speaking":
  // - If event has a source agent → that agent is speaking
  // - If event was processed by an agent (Heimdall) → show processor
  // - Otherwise → System (daemon)
  const processor = entry.processed_by_agent;
  const speaker = source
    || (processor && entry.event_type !== "agent_ping" ? processor : null)
    || { name: "System", avatar_emoji: "⚙️" };
  const isPing = entry.event_type === "agent_ping";

  return (
    <div className="flex gap-2.5 px-2 py-2.5 rounded-lg hover:bg-base-800/40 transition-colors">
      {/* Avatar */}
      <div className="flex-shrink-0">
        <div
          className={cn(
            "w-8 h-8 rounded-full flex items-center justify-center text-base border",
            isPing
              ? "bg-accent-500/10 border-accent-500/30"
              : "bg-base-800 border-base-700/50",
          )}
        >
          {speaker.avatar_emoji || "⚙️"}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Header */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-sm font-semibold text-base-100">
            {speaker.name}
          </span>
          {target && (
            <>
              <ArrowRight className="w-3 h-3 text-base-600" />
              <span className="text-sm text-base-300">
                {target.avatar_emoji} {target.name}
              </span>
            </>
          )}
          <span
            className={cn(
              "text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full",
              config.color,
              "bg-current/10",
            )}
          >
            {config.emoji} {config.label}
          </span>
          <span className="text-[10px] text-base-600 ml-auto flex-shrink-0">
            {formatRelativeTime(entry.created_at)}
          </span>
        </div>

        {/* Task link */}
        {task && (
          <button
            onClick={() => onTaskClick(task.id)}
            className="flex items-center gap-1 mt-1 text-[11px] text-base-500 hover:text-accent-400 transition-colors max-w-full"
          >
            <ExternalLink className="w-3 h-3 flex-shrink-0" />
            <span className="truncate">{task.title}</span>
          </button>
        )}

        {/* Message body */}
        {displayContent && (
          <div className="mt-1.5 text-[13px] text-base-300 leading-relaxed whitespace-pre-wrap break-words bg-base-800/30 rounded-lg px-3 py-2 border border-base-800/50">
            {displayContent}
          </div>
        )}

        {isLong && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-[11px] text-accent-500 hover:text-accent-400 mt-1 transition-colors"
          >
            {expanded ? "Show less" : "Show more"}
          </button>
        )}

        {/* Show processor when different from speaker (e.g. Heimdall processed this) */}
        {processor && processor.name !== speaker.name && (
          <div className="flex items-center gap-1 mt-1.5 text-[10px] text-base-600">
            <span>{processor.avatar_emoji}</span>
            <span>{processor.name}</span>
            <span>•</span>
            <span className={cn(
              entry.status === "completed" ? "text-emerald-500" : "text-base-500",
            )}>
              {entry.status}
            </span>
          </div>
        )}
      </div>
    </div>
  );
});
