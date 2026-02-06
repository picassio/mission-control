/**
 * Agent Detail Modal - TimeFlow-inspired member detail view
 * 
 * Features:
 * - Large avatar with status indicator
 * - Quick stats cards
 * - Specialties tags
 * - Recent tasks list
 * - Clean modal design
 */

import { useEffect, useState } from "react";
import { X, Clock, CheckCircle2, Zap, Wifi, WifiOff, Target, FileText } from "lucide-react";
import { useAgentDocuments } from "../hooks/useDocuments";
import { cn } from "../lib/utils";
import type { Agent, Task } from "../lib/database.types";
import { formatRelativeTime } from "../lib/formatters";
import { supabase } from "../lib/supabase";

interface AgentDetailModalProps {
  agent: Agent;
  onClose: () => void;
}

// Status configuration
const STATUS_CONFIG = {
  active: {
    label: "Online",
    icon: Wifi,
    color: "text-emerald-400",
    bgColor: "bg-emerald-500/10",
    dotColor: "bg-emerald-400",
  },
  blocked: {
    label: "Blocked",
    icon: WifiOff,
    color: "text-rose-400",
    bgColor: "bg-rose-500/10",
    dotColor: "bg-rose-400",
  },
  idle: {
    label: "Standby",
    icon: Clock,
    color: "text-amber-400",
    bgColor: "bg-amber-500/10",
    dotColor: "bg-amber-400",
  },
  offline: {
    label: "Offline",
    icon: WifiOff,
    color: "text-base-500",
    bgColor: "bg-base-800",
    dotColor: "bg-base-500",
  },
} as const;

// Level configuration
const LEVEL_CONFIG = {
  lead: { label: "Team Lead", className: "bg-amber-500/20 text-amber-400" },
  specialist: { label: "Specialist", className: "bg-accent-500/20 text-accent-400" },
  intern: { label: "Intern", className: "bg-purple-500/20 text-purple-400" },
} as const;

// Task status colors
const TASK_STATUS_COLORS: Record<string, string> = {
  inbox: "bg-base-500",
  assigned: "bg-amber-500",
  in_progress: "bg-blue-500",
  review: "bg-purple-500",
  done: "bg-emerald-500",
  blocked: "bg-rose-500",
  archived: "bg-base-600",
};

export function AgentDetailModal({ agent, onClose }: AgentDetailModalProps) {
  const [recentTasks, setRecentTasks] = useState<Task[]>([]);
  const [taskStats, setTaskStats] = useState({ completed: 0, inProgress: 0, total: 0 });
  const [loadingTasks, setLoadingTasks] = useState(true);
  
  // Fetch agent's documents
  const { data: documentsData, isLoading: loadingDocs } = useAgentDocuments(agent.id);
  const agentDocuments = documentsData?.documents || [];

  // Determine agent status
  const getStatus = () => {
    if (agent.status === "active") return "active";
    if (agent.status === "blocked") return "blocked";
    if (agent.status === "offline") return "offline";
    if (agent.last_heartbeat) {
      const lastBeat = new Date(agent.last_heartbeat).getTime();
      if (Date.now() - lastBeat < 20 * 60 * 1000) return "active";
    }
    return "idle";
  };

  const status = getStatus();
  const statusConfig = STATUS_CONFIG[status];
  const levelConfig = LEVEL_CONFIG[agent.level];
  const StatusIcon = statusConfig.icon;

  // Get last heartbeat text
  const getLastHeartbeat = () => {
    if (!agent.last_heartbeat) return "Never";
    return formatRelativeTime(agent.last_heartbeat);
  };

  // Handle Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // Fetch agent's recent tasks
  useEffect(() => {
    const fetchTasks = async () => {
      setLoadingTasks(true);
      try {
        const { data: tasks } = await supabase
          .from("tasks")
          .select("*")
          .contains("assignee_ids", [agent.id])
          .order("updated_at", { ascending: false })
          .limit(5);

        if (tasks) {
          const typedTasks = tasks as Task[];
          setRecentTasks(typedTasks);
          setTaskStats({
            completed: typedTasks.filter((t) => t.status === "done").length,
            inProgress: typedTasks.filter((t) => t.status === "in_progress").length,
            total: typedTasks.length,
          });
        }
      } catch (error) {
        console.error("Failed to fetch agent tasks:", error);
      } finally {
        setLoadingTasks(false);
      }
    };

    fetchTasks();
  }, [agent.id]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      {/* Modal */}
      <div
        className="relative w-full max-w-lg bg-base-900 rounded-2xl border border-base-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-base-800">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-lg text-base-400 hover:text-base-200 hover:bg-base-800 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-start gap-4">
            {/* Avatar */}
            <div className="relative flex-shrink-0">
              <div className="w-16 h-16 rounded-full bg-base-800 flex items-center justify-center text-3xl border border-base-700">
                {agent.avatar_emoji}
              </div>
              <div
                className={cn(
                  "absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-base-900",
                  statusConfig.dotColor
                )}
              />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold text-base-100">{agent.name}</h2>
                <span className={cn("px-2 py-0.5 text-xs font-medium rounded", levelConfig.className)}>
                  {levelConfig.label}
                </span>
              </div>
              <p className="text-sm text-base-400 mt-0.5">{agent.role}</p>
              <div className="flex items-center gap-3 mt-2">
                <div
                  className={cn(
                    "flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium",
                    statusConfig.bgColor,
                    statusConfig.color
                  )}
                >
                  <StatusIcon className="w-3 h-3" />
                  <span>{statusConfig.label}</span>
                </div>
                <span className="text-xs text-base-500">
                  Last seen: {getLastHeartbeat()}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-3 gap-3 mt-6">
            <div className="bg-base-800/50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-base-400 mb-1">
                <Clock className="w-4 h-4" />
                <span className="text-xs font-medium">Heartbeat</span>
              </div>
              <span className={cn("text-lg font-bold", status === "active" ? "text-emerald-400" : "text-base-100")}>
                {status === "active" ? "Active" : getLastHeartbeat()}
              </span>
            </div>
            <div className="bg-base-800/50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-base-400 mb-1">
                <CheckCircle2 className="w-4 h-4" />
                <span className="text-xs font-medium">Completed</span>
              </div>
              <span className="text-lg font-bold text-base-100">
                {taskStats.completed}
              </span>
            </div>
            <div className="bg-base-800/50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-base-400 mb-1">
                <Zap className="w-4 h-4" />
                <span className="text-xs font-medium">Active</span>
              </div>
              <span className="text-lg font-bold text-base-100">
                {taskStats.inProgress}
              </span>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[50vh] overflow-y-auto">
          {/* Specialties */}
          {agent.specialties && agent.specialties.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-base-400 uppercase tracking-wider mb-3">
                Specialties
              </h3>
              <div className="flex flex-wrap gap-2">
                {agent.specialties.map((specialty) => (
                  <span
                    key={specialty}
                    className="px-2.5 py-1 text-xs font-medium rounded-lg bg-accent-500/10 text-accent-400"
                  >
                    {specialty}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Description */}
          {agent.description && (
            <div>
              <h3 className="text-sm font-medium text-base-400 uppercase tracking-wider mb-3">
                About
              </h3>
              <p className="text-sm text-base-300 leading-relaxed">
                {agent.description}
              </p>
            </div>
          )}

          {/* Recent Tasks */}
          <div>
            <h3 className="text-sm font-medium text-base-400 uppercase tracking-wider mb-3">
              Recent Tasks
            </h3>
            {loadingTasks ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 bg-base-800 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : recentTasks.length === 0 ? (
              <div className="text-center py-6 text-base-500">
                <Target className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No tasks assigned yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {recentTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-3 p-3 bg-base-800/50 rounded-lg"
                  >
                    <div
                      className={cn(
                        "w-1 h-8 rounded-full flex-shrink-0",
                        TASK_STATUS_COLORS[task.status] || "bg-base-600"
                      )}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-base-200 truncate">{task.title}</p>
                      <p className="text-xs text-base-500 mt-0.5">
                        {task.status.replace("_", " ").charAt(0).toUpperCase() +
                          task.status.replace("_", " ").slice(1)}
                      </p>
                    </div>
                    <span className="text-xs text-base-500 flex-shrink-0">
                      {formatRelativeTime(task.updated_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Documents */}
          <div>
            <h3 className="text-sm font-medium text-base-400 uppercase tracking-wider mb-3">
              Documents
            </h3>
            {loadingDocs ? (
              <div className="space-y-2">
                {[1, 2].map((i) => (
                  <div key={i} className="h-12 bg-base-800 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : agentDocuments.length === 0 ? (
              <div className="text-center py-6 text-base-500">
                <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No documents yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {agentDocuments.slice(0, 5).map((doc) => (
                  <a
                    key={doc.id}
                    href={`/documents?search=${encodeURIComponent(doc.title)}`}
                    className="flex items-center gap-3 p-3 bg-base-800/50 rounded-lg hover:bg-base-800 transition-colors group"
                  >
                    <span className="text-lg flex-shrink-0">
                      {doc.type === 'deliverable' ? '📦' : 
                       doc.type === 'research' ? '🔬' : 
                       doc.type === 'protocol' ? '📋' : '📄'}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-base-200 truncate group-hover:text-accent-400 transition-colors">
                        {doc.title}
                      </p>
                      <p className="text-xs text-base-500 mt-0.5">
                        {doc.type.charAt(0).toUpperCase() + doc.type.slice(1)}
                      </p>
                    </div>
                    <span className="text-xs text-base-500 flex-shrink-0">
                      {formatRelativeTime(doc.updated_at)}
                    </span>
                  </a>
                ))}
                {agentDocuments.length > 5 && (
                  <a
                    href={`/documents?agentId=${agent.id}`}
                    className="block text-center py-2 text-xs text-accent-400 hover:text-accent-300 transition-colors"
                  >
                    View all {agentDocuments.length} documents →
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-base-800 flex items-center justify-between text-xs text-base-500">
          <span>Created {formatRelativeTime(agent.created_at)}</span>
          <span className="font-mono opacity-60">ID: {agent.id.slice(0, 8)}</span>
        </div>
      </div>
    </div>
  );
}

export default AgentDetailModal;
