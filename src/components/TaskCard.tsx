/**
 * Task card component - mobile responsive.
 */

import type { Task, Agent, TaskStatus, TaskPriority } from "../lib/database.types";

interface TaskCardProps {
  task: Task;
  agents?: Agent[];
  onClick?: () => void;
  compact?: boolean;
}

export function TaskCard({ task, agents = [], onClick, compact = false }: TaskCardProps) {
  const assignedAgents = agents.filter(a => task.assignee_ids?.includes(a.id));
  const isOverdue = task.due_date && new Date(task.due_date).getTime() < Date.now() && task.status !== "done";
  
  return (
    <div
      onClick={onClick}
      className={`task-card bg-[--color-bg-card] rounded-lg border border-[--color-border] 
                 cursor-pointer hover:border-blue-300 transition-all
                 ${compact ? "p-3" : "p-4"}`}
    >
      {/* Header: Priority + Status */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <PriorityBadge priority={task.priority} />
        <StatusBadge status={task.status} />
      </div>
      
      {/* Title */}
      <h3 className={`font-medium text-[--color-text-primary] line-clamp-2 
                     ${compact ? "text-sm" : "text-base"}`}>
        {task.title}
      </h3>
      
      {/* Description (non-compact only) */}
      {!compact && task.description && (
        <p className="text-sm text-[--color-text-secondary] line-clamp-2 mt-1">
          {task.description}
        </p>
      )}
      
      {/* Footer */}
      <div className="flex items-center justify-between mt-3 gap-2">
        {/* Assignees */}
        <div className="flex -space-x-2">
          {assignedAgents.slice(0, 3).map((agent) => (
            <div
              key={agent.id}
              title={agent.name}
              className="w-6 h-6 rounded-full flex items-center justify-center text-xs border-2 border-white"
              style={{ backgroundColor: agent.color + "30" }}
            >
              {agent.avatar_emoji}
            </div>
          ))}
          {assignedAgents.length > 3 && (
            <div className="w-6 h-6 rounded-full bg-[--color-bg-main] flex items-center justify-center text-xs border-2 border-white">
              +{assignedAgents.length - 3}
            </div>
          )}
          {assignedAgents.length === 0 && (
            <span className="text-xs text-[--color-text-muted]">Unassigned</span>
          )}
        </div>
        
        {/* Due date / Tags */}
        <div className="flex items-center gap-2">
          {isOverdue && (
            <span className="text-xs text-red-600 font-medium">Overdue</span>
          )}
          {task.due_date && !isOverdue && task.status !== "done" && (
            <span className="text-xs text-[--color-text-muted]">
              {formatDueDate(new Date(task.due_date).getTime())}
            </span>
          )}
          {task.tags && task.tags.length > 0 && (
            <div className="hidden sm:flex gap-1">
              {task.tags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="px-1.5 py-0.5 bg-[--color-bg-main] rounded text-xs text-[--color-text-muted]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const colors = {
    low: "bg-gray-100 text-gray-600",
    medium: "bg-blue-100 text-blue-700",
    high: "bg-orange-100 text-orange-700",
    urgent: "bg-red-100 text-red-700",
  };
  
  const icons = {
    low: "↓",
    medium: "→",
    high: "↑",
    urgent: "⚡",
  };
  
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${colors[priority]}`}>
      <span>{icons[priority]}</span>
      <span className="hidden sm:inline capitalize">{priority}</span>
    </span>
  );
}

function StatusBadge({ status }: { status: TaskStatus }) {
  const colors: Record<TaskStatus, string> = {
    inbox: "bg-gray-100 text-gray-600",
    assigned: "bg-yellow-100 text-yellow-700",
    in_progress: "bg-blue-100 text-blue-700",
    review: "bg-purple-100 text-purple-700",
    blocked: "bg-red-100 text-red-700",
    done: "bg-green-100 text-green-700",
  };
  
  const labels: Record<TaskStatus, string> = {
    inbox: "Inbox",
    assigned: "Assigned",
    in_progress: "In Progress",
    review: "Review",
    blocked: "Blocked",
    done: "Done",
  };
  
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${colors[status]}`}>
      {labels[status]}
    </span>
  );
}

function formatDueDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffDays = Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays > 0 && diffDays <= 7) return `${diffDays}d`;
  
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default TaskCard;
