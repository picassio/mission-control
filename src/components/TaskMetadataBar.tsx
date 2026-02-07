/**
 * Task Metadata Bar — Status, Priority, and Assignee dropdowns
 * Extracted from TaskDetail.tsx to reduce component size.
 */
import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check, Users, Flame, Minus } from "lucide-react";
import { cn } from "../lib/utils";
import { getTaskStatus } from "../lib/constants";
import type { TaskStatus, TaskPriority, Agent } from "../lib/database.types";

// Status icons
import {
  Inbox, UserCheck, Zap, Eye, CheckCircle2, AlertCircle,
  Archive, MessageCircle, FlaskConical,
} from "lucide-react";

const STATUS_ICONS: Record<string, typeof Inbox> = {
  inbox: Inbox, planning: MessageCircle, assigned: UserCheck,
  in_progress: Zap, blocked: AlertCircle, testing: FlaskConical,
  review: Eye, done: CheckCircle2, archived: Archive,
};

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof Inbox }> = Object.fromEntries(
  Object.keys(STATUS_ICONS).map((key) => {
    const ts = getTaskStatus(key);
    return [key, { label: ts.label, color: ts.color, icon: STATUS_ICONS[key] }];
  }),
) as Record<string, { label: string; color: string; icon: typeof Inbox }>;

const PRIORITY_CONFIG: Record<TaskPriority, { label: string; color: string; icon: typeof Flame | typeof Minus | null }> = {
  urgent: { label: "Urgent", color: "text-rose-500", icon: Flame },
  high: { label: "High", color: "text-orange-500", icon: Flame },
  medium: { label: "Medium", color: "text-amber-500", icon: Minus },
  low: { label: "Low", color: "text-base-500", icon: null },
};

interface TaskMetadataBarProps {
  status: TaskStatus;
  priority: TaskPriority;
  assigneeIds: string[];
  agents: Agent[] | undefined;
  onStatusChange: (status: TaskStatus) => void;
  onPriorityChange: (priority: TaskPriority) => void;
  onToggleAssignee: (agentId: string) => void;
}

export function TaskMetadataBar({
  status,
  priority,
  assigneeIds,
  agents,
  onStatusChange,
  onPriorityChange,
  onToggleAssignee,
}: TaskMetadataBarProps) {
  const [statusOpen, setStatusOpen] = useState(false);
  const [priorityOpen, setPriorityOpen] = useState(false);
  const [assigneeOpen, setAssigneeOpen] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);
  const priorityRef = useRef<HTMLDivElement>(null);
  const assigneeRef = useRef<HTMLDivElement>(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    if (!statusOpen && !priorityOpen && !assigneeOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (statusOpen && statusRef.current && !statusRef.current.contains(event.target as Node)) setStatusOpen(false);
      if (priorityOpen && priorityRef.current && !priorityRef.current.contains(event.target as Node)) setPriorityOpen(false);
      if (assigneeOpen && assigneeRef.current && !assigneeRef.current.contains(event.target as Node)) setAssigneeOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [statusOpen, priorityOpen, assigneeOpen]);

  const statusConfig = STATUS_CONFIG[status] || STATUS_CONFIG.inbox;
  const priorityConfig = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.medium;
  const selectedAssignees = (agents || []).filter((a) => assigneeIds.includes(a.id));

  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Status dropdown */}
      <div className="relative" ref={statusRef}>
        <button
          type="button"
          onClick={() => setStatusOpen(!statusOpen)}
          className={cn(
            "flex items-center gap-2 px-3 py-2 bg-base-800 border rounded-lg text-sm transition-all duration-150",
            statusOpen ? "ring-2 ring-accent-500/20 border-accent-500" : "border-base-700 hover:border-base-600",
          )}
        >
          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: statusConfig.color }} />
          <span className="text-base-200">{statusConfig.label}</span>
          <ChevronDown className={cn("w-3.5 h-3.5 text-base-400 transition-transform duration-150", statusOpen && "rotate-180")} />
        </button>
        {statusOpen && (
          <div className="absolute top-full left-0 mt-1.5 min-w-[160px] bg-base-800 border border-base-700 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="p-1.5 max-h-64 overflow-y-auto">
              {(Object.keys(STATUS_CONFIG) as TaskStatus[]).map((s) => {
                const config = STATUS_CONFIG[s];
                return (
                  <button key={s} type="button"
                    onClick={() => { onStatusChange(s); setStatusOpen(false); }}
                    className={cn(
                      "w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-sm transition-colors",
                      status === s ? "bg-accent-500/10 text-base-100" : "text-base-300 hover:bg-base-700/50",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: config.color }} />
                      {config.label}
                    </span>
                    {status === s && <Check className="w-4 h-4 text-accent-500" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Priority dropdown */}
      <div className="relative" ref={priorityRef}>
        <button
          type="button"
          onClick={() => setPriorityOpen(!priorityOpen)}
          className={cn(
            "flex items-center gap-2 px-3 py-2 bg-base-800 border rounded-lg text-sm transition-all duration-150",
            priorityOpen ? "ring-2 ring-accent-500/20 border-accent-500" : "border-base-700 hover:border-base-600",
            priorityConfig.color,
          )}
        >
          {priorityConfig.icon && <priorityConfig.icon className="w-4 h-4" />}
          <span>{priorityConfig.label}</span>
          <ChevronDown className={cn("w-3.5 h-3.5 text-base-400 transition-transform duration-150", priorityOpen && "rotate-180")} />
        </button>
        {priorityOpen && (
          <div className="absolute top-full left-0 mt-1.5 min-w-[150px] bg-base-800 border border-base-700 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="p-1.5">
              {(Object.keys(PRIORITY_CONFIG) as TaskPriority[]).map((p) => {
                const config = PRIORITY_CONFIG[p];
                return (
                  <button key={p} type="button"
                    onClick={() => { onPriorityChange(p); setPriorityOpen(false); }}
                    className={cn(
                      "w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-sm transition-colors",
                      priority === p ? "bg-accent-500/10" : "hover:bg-base-700/50",
                      config.color,
                    )}
                  >
                    <span className="flex items-center gap-2">
                      {config.icon && <config.icon className="w-4 h-4" />}
                      {config.label}
                    </span>
                    {priority === p && <Check className="w-4 h-4 text-accent-500" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Assignee dropdown */}
      <div className="relative" ref={assigneeRef}>
        <button
          type="button"
          onClick={() => setAssigneeOpen(!assigneeOpen)}
          className={cn(
            "flex items-center gap-2 px-3 py-2 bg-base-800 border rounded-lg text-sm transition-all duration-150",
            assigneeOpen ? "ring-2 ring-accent-500/20 border-accent-500" : "border-base-700 hover:border-base-600",
          )}
        >
          <Users className="w-4 h-4 text-base-400" />
          {selectedAssignees.length > 0 ? (
            <div className="flex items-center -space-x-1">
              {selectedAssignees.slice(0, 3).map((agent) => (
                <span key={agent.id} className="w-5 h-5 rounded-full bg-base-700 border border-base-800 flex items-center justify-center text-xs" title={agent.name}>
                  {agent.avatar_emoji}
                </span>
              ))}
              {selectedAssignees.length > 3 && <span className="text-xs text-base-400 ml-1">+{selectedAssignees.length - 3}</span>}
            </div>
          ) : (
            <span className="text-base-400">Unassigned</span>
          )}
          <ChevronDown className={cn("w-3.5 h-3.5 text-base-400 transition-transform duration-150", assigneeOpen && "rotate-180")} />
        </button>
        {assigneeOpen && (
          <div className="absolute top-full left-0 mt-1.5 min-w-[200px] bg-base-800 border border-base-700 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="p-1.5 max-h-64 overflow-y-auto">
              {agents?.map((agent) => {
                const isSelected = assigneeIds.includes(agent.id);
                return (
                  <button key={agent.id} type="button"
                    onClick={() => onToggleAssignee(agent.id)}
                    className={cn(
                      "w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-sm transition-colors",
                      isSelected ? "bg-accent-500/10 text-base-100" : "text-base-300 hover:bg-base-700/50",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span className="text-lg">{agent.avatar_emoji}</span>
                      <span>{agent.name}</span>
                    </span>
                    {isSelected && <Check className="w-4 h-4 text-accent-500" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
