/**
 * Agent Detail Modal
 * Shows detailed information about an agent when clicked in the sidebar
 */

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import type { Agent, Task } from "../lib/database.types";
import { formatDateTime } from "../lib/utils";
import { supabase } from "../lib/supabase";

interface AgentDetailModalProps {
  agent: Agent;
  onClose: () => void;
}

const STATUS_CONFIG = {
  active: {
    label: "WORKING",
    color: "text-green-400",
    bgColor: "bg-green-500/20",
    dotColor: "bg-green-500",
  },
  blocked: {
    label: "BLOCKED",
    color: "text-red-400",
    bgColor: "bg-red-500/20",
    dotColor: "bg-red-500",
  },
  idle: {
    label: "STANDBY",
    color: "text-yellow-400",
    bgColor: "bg-yellow-500/20",
    dotColor: "bg-yellow-500",
  },
  offline: {
    label: "OFFLINE",
    color: "text-gray-400",
    bgColor: "bg-gray-500/20",
    dotColor: "bg-gray-500",
  },
} as const;

const LEVEL_CONFIG = {
  lead: {
    label: "TEAM LEAD",
    color: "text-yellow-400",
    bgColor: "bg-yellow-500/20",
    icon: "👑",
  },
  specialist: {
    label: "SPECIALIST",
    color: "text-cyan-400",
    bgColor: "bg-cyan-500/20",
    icon: "⚡",
  },
  intern: {
    label: "INTERN",
    color: "text-purple-400",
    bgColor: "bg-purple-500/20",
    icon: "🌱",
  },
} as const;

export function AgentDetailModal({ agent, onClose }: AgentDetailModalProps) {
  const [recentTasks, setRecentTasks] = useState<Task[]>([]);
  const [taskStats, setTaskStats] = useState({ completed: 0, inProgress: 0 });
  const [loadingTasks, setLoadingTasks] = useState(true);

  const statusInfo = STATUS_CONFIG[agent.status] || STATUS_CONFIG.offline;
  const levelInfo = LEVEL_CONFIG[agent.level] || LEVEL_CONFIG.specialist;

  // Handle Escape key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // Fetch agent's recent tasks
  useEffect(() => {
    const fetchTasks = async () => {
      setLoadingTasks(true);
      try {
        // Get recent tasks assigned to this agent
        const { data: tasks } = await supabase
          .from("tasks")
          .select("*")
          .contains("assignee_ids", [agent.id])
          .order("updated_at", { ascending: false })
          .limit(5);

        if (tasks) {
          const typedTasks = tasks as Task[];
          setRecentTasks(typedTasks);
          const completed = typedTasks.filter(
            (t) => t.status === "done",
          ).length;
          const inProgress = typedTasks.filter(
            (t) => t.status === "in_progress",
          ).length;
          setTaskStats({ completed, inProgress });
        }
      } catch (error) {
        console.error("Failed to fetch agent tasks:", error);
      } finally {
        setLoadingTasks(false);
      }
    };

    fetchTasks();
  }, [agent.id]);

  // Calculate uptime based on last heartbeat
  const getUptimeStatus = () => {
    if (!agent.last_heartbeat) return { text: "Never", isOnline: false };
    const lastBeat = new Date(agent.last_heartbeat).getTime();
    const now = Date.now();
    const diffMins = Math.floor((now - lastBeat) / 60000);

    if (diffMins < 5) return { text: "Online now", isOnline: true };
    if (diffMins < 60)
      return { text: `${diffMins}m ago`, isOnline: diffMins < 20 };
    if (diffMins < 1440)
      return { text: `${Math.floor(diffMins / 60)}h ago`, isOnline: false };
    return { text: `${Math.floor(diffMins / 1440)}d ago`, isOnline: false };
  };

  const uptimeStatus = getUptimeStatus();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="agent-modal-title"
    >
      <div
        className="bg-[--color-bg-card] rounded-xl w-full max-w-lg overflow-hidden border border-[--color-border] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative px-6 py-5 border-b border-[--color-border] bg-gradient-to-r from-[--color-bg-muted]/50 to-transparent">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 hover:bg-[--color-bg-muted] rounded-lg transition-colors text-[--color-text-muted] hover:text-[--color-text-primary]"
            aria-label="Close agent details"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>

          <div className="flex items-start gap-4">
            <div className="relative">
              <div className="w-16 h-16 rounded-xl bg-[--color-bg-muted] flex items-center justify-center text-4xl border border-[--color-border]">
                {agent.avatar_emoji}
              </div>
              {/* Online indicator */}
              <div
                className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-[--color-bg-card] ${uptimeStatus.isOnline ? "bg-green-500" : "bg-gray-500"}`}
              />
            </div>
            <div className="flex-1 min-w-0">
              <h2
                id="agent-modal-title"
                className="text-xl font-bold text-[--color-text-primary]"
              >
                {agent.name}
              </h2>
              <p className="text-sm text-[--color-text-secondary] mt-0.5">
                {agent.role}
              </p>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold rounded ${statusInfo.bgColor} ${statusInfo.color}`}
                >
                  {statusInfo.label}
                </span>
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold rounded ${levelInfo.bgColor} ${levelInfo.color}`}
                >
                  {levelInfo.icon} {levelInfo.label}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 max-h-[60vh] overflow-y-auto">
          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-3">
            <StatCard
              icon="💓"
              label="Last Heartbeat"
              value={uptimeStatus.text}
              highlight={uptimeStatus.isOnline}
            />
            <StatCard
              icon="✅"
              label="Completed"
              value={taskStats.completed.toString()}
            />
            <StatCard
              icon="🔄"
              label="In Progress"
              value={taskStats.inProgress.toString()}
            />
          </div>

          {/* Specialties */}
          <section>
            <SectionHeader icon="🎯" title="Specialties" />
            <div className="flex flex-wrap gap-2 mt-2">
              {agent.specialties.map((specialty) => (
                <span
                  key={specialty}
                  className="px-2.5 py-1 bg-[--color-accent-primary]/15 text-[--color-accent-primary] text-xs font-semibold rounded-lg"
                >
                  {specialty}
                </span>
              ))}
            </div>
          </section>

          {/* Description */}
          {agent.description && (
            <section>
              <SectionHeader icon="📋" title="About" />
              <div className="mt-2 prose prose-sm prose-invert max-w-none">
                <ReactMarkdown
                  components={{
                    p: ({ children }) => (
                      <p className="text-sm text-[--color-text-secondary] leading-relaxed">
                        {children}
                      </p>
                    ),
                    strong: ({ children }) => (
                      <strong className="text-[--color-text-primary]">
                        {children}
                      </strong>
                    ),
                  }}
                >
                  {agent.description}
                </ReactMarkdown>
              </div>
            </section>
          )}

          {/* Recent Tasks */}
          <section>
            <SectionHeader icon="📝" title="Recent Tasks" />
            <div className="mt-2 space-y-2">
              {loadingTasks ? (
                <div className="space-y-2">
                  {[1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-12 bg-[--color-bg-muted] rounded-lg animate-pulse"
                    />
                  ))}
                </div>
              ) : recentTasks.length === 0 ? (
                <p className="text-sm text-[--color-text-muted] italic py-3 text-center bg-[--color-bg-muted]/30 rounded-lg">
                  No tasks assigned yet
                </p>
              ) : (
                recentTasks.map((task) => (
                  <TaskItem key={task.id} task={task} />
                ))
              )}
            </div>
          </section>

          {/* Session Info */}
          {agent.session_key && (
            <section>
              <SectionHeader icon="🔑" title="Session" />
              <div className="mt-2 p-3 bg-[--color-bg-muted]/50 rounded-lg border border-[--color-border]/50">
                <code className="text-xs text-[--color-text-muted] font-mono break-all">
                  {agent.session_key.substring(0, 20)}...
                </code>
              </div>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[--color-border] bg-[--color-bg-muted]/30 flex items-center justify-between text-xs text-[--color-text-muted]">
          <span>
            Created {formatDateTime(new Date(agent.created_at).getTime())}
          </span>
          <span className="font-mono opacity-60">
            ID: {agent.id.substring(0, 8)}
          </span>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ icon, title }: { icon: string; title: string }) {
  return (
    <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[--color-text-muted] uppercase">
      <span>{icon}</span>
      {title}
    </h3>
  );
}

interface StatCardProps {
  icon: string;
  label: string;
  value: string;
  highlight?: boolean;
}

function StatCard({ icon, label, value, highlight }: StatCardProps) {
  return (
    <div className="p-3 bg-[--color-bg-muted]/50 rounded-lg border border-[--color-border]/50 text-center">
      <div className="text-lg mb-1">{icon}</div>
      <div
        className={`text-sm font-bold ${highlight ? "text-green-400" : "text-[--color-text-primary]"}`}
      >
        {value}
      </div>
      <div className="text-[10px] text-[--color-text-muted] uppercase tracking-wide">
        {label}
      </div>
    </div>
  );
}

const TASK_STATUS_COLORS: Record<string, string> = {
  inbox: "bg-gray-500",
  assigned: "bg-yellow-500",
  in_progress: "bg-cyan-500",
  review: "bg-purple-500",
  done: "bg-green-500",
  blocked: "bg-red-500",
};

function TaskItem({ task }: { task: Task }) {
  const statusColor = TASK_STATUS_COLORS[task.status] || "bg-gray-500";

  return (
    <div className="flex items-center gap-3 p-2.5 bg-[--color-bg-muted]/30 rounded-lg border border-[--color-border]/50 hover:border-[--color-border] transition-colors">
      <div className={`w-2 h-2 rounded-full ${statusColor} flex-shrink-0`} />
      <div className="flex-1 min-w-0">
        <p className="text-sm text-[--color-text-primary] truncate">
          {task.title}
        </p>
        <p className="text-[10px] text-[--color-text-muted]">
          {task.status.replace("_", " ").toUpperCase()} ·{" "}
          {formatDateTime(new Date(task.updated_at).getTime())}
        </p>
      </div>
    </div>
  );
}

export default AgentDetailModal;
