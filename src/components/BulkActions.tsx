import { useState } from "react";
import { useToast } from "./Toast";
import { ConfirmDialog } from "./ConfirmDialog";
import { tasksApi } from "../lib/api";
import type { Agent, TaskStatus, TaskPriority } from "../lib/database.types";

interface BulkActionsProps {
  selectedIds: string[];
  onClearSelection: () => void;
  onActionComplete: () => void;
  agents: Agent[];
}

export function BulkActions({
  selectedIds,
  onClearSelection,
  onActionComplete,
  agents,
}: BulkActionsProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [showAssignMenu, setShowAssignMenu] = useState(false);
  const [showPriorityMenu, setShowPriorityMenu] = useState(false);
  const toast = useToast();

  const count = selectedIds.length;

  const handleBulkStatusChange = async (status: TaskStatus) => {
    setIsProcessing(true);
    setShowStatusMenu(false);
    try {
      await Promise.all(
        selectedIds.map((id) => tasksApi.update(id, { status })),
      );
      toast.success(
        "Status updated",
        `${count} task${count > 1 ? "s" : ""} moved to ${status.replace("_", " ")}`,
      );
      onActionComplete();
      onClearSelection();
    } catch (error) {
      toast.error(
        "Failed to update status",
        "Some tasks may not have been updated",
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBulkAssign = async (agentId: string | null) => {
    setIsProcessing(true);
    setShowAssignMenu(false);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          tasksApi.update(id, {
            assignee_ids: agentId ? [agentId] : [],
            status: agentId ? "assigned" : "inbox",
          }),
        ),
      );
      const agentName = agentId
        ? agents.find((a) => a.id === agentId)?.name || "agent"
        : "unassigned";
      toast.success(
        "Tasks assigned",
        `${count} task${count > 1 ? "s" : ""} ${agentId ? `assigned to ${agentName}` : "unassigned"}`,
      );
      onActionComplete();
      onClearSelection();
    } catch (error) {
      toast.error(
        "Failed to assign tasks",
        "Some tasks may not have been updated",
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBulkPriorityChange = async (priority: TaskPriority) => {
    setIsProcessing(true);
    setShowPriorityMenu(false);
    try {
      await Promise.all(
        selectedIds.map((id) => tasksApi.update(id, { priority })),
      );
      toast.success(
        "Priority updated",
        `${count} task${count > 1 ? "s" : ""} set to ${priority}`,
      );
      onActionComplete();
      onClearSelection();
    } catch (error) {
      toast.error(
        "Failed to update priority",
        "Some tasks may not have been updated",
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBulkDelete = async () => {
    setIsProcessing(true);
    try {
      await Promise.all(selectedIds.map((id) => tasksApi.delete(id)));
      toast.success(
        "Tasks deleted",
        `${count} task${count > 1 ? "s" : ""} permanently deleted`,
      );
      onActionComplete();
      onClearSelection();
    } catch (error) {
      toast.error(
        "Failed to delete tasks",
        "Some tasks may not have been deleted",
      );
    } finally {
      setIsProcessing(false);
      setShowDeleteConfirm(false);
    }
  };

  if (count === 0) return null;

  return (
    <>
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-slide-up">
        <div className="flex items-center gap-3 px-4 py-3 bg-[--color-bg-card] border border-[--color-accent-primary] rounded-xl shadow-lg shadow-[--color-accent-primary]/20">
          {/* Selection count */}
          <div className="flex items-center gap-2 pr-3 border-r border-[--color-border]">
            <span className="w-6 h-6 flex items-center justify-center bg-[--color-accent-primary] text-[--color-bg-main] rounded-full text-xs font-bold">
              {count}
            </span>
            <span className="text-sm text-[--color-text-secondary]">
              selected
            </span>
          </div>

          {/* Status dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setShowStatusMenu(!showStatusMenu);
                setShowAssignMenu(false);
                setShowPriorityMenu(false);
              }}
              disabled={isProcessing}
              className="px-3 py-1.5 text-xs bg-[--color-bg-muted] hover:bg-[--color-border] rounded-lg transition-colors disabled:opacity-50"
            >
              Status ▾
            </button>
            {showStatusMenu && <StatusMenu onSelect={handleBulkStatusChange} />}
          </div>

          {/* Assign dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setShowAssignMenu(!showAssignMenu);
                setShowStatusMenu(false);
                setShowPriorityMenu(false);
              }}
              disabled={isProcessing}
              className="px-3 py-1.5 text-xs bg-[--color-bg-muted] hover:bg-[--color-border] rounded-lg transition-colors disabled:opacity-50"
            >
              Assign ▾
            </button>
            {showAssignMenu && (
              <AssignMenu agents={agents} onSelect={handleBulkAssign} />
            )}
          </div>

          {/* Priority dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setShowPriorityMenu(!showPriorityMenu);
                setShowStatusMenu(false);
                setShowAssignMenu(false);
              }}
              disabled={isProcessing}
              className="px-3 py-1.5 text-xs bg-[--color-bg-muted] hover:bg-[--color-border] rounded-lg transition-colors disabled:opacity-50"
            >
              Priority ▾
            </button>
            {showPriorityMenu && (
              <PriorityMenu onSelect={handleBulkPriorityChange} />
            )}
          </div>

          {/* Delete button */}
          <button
            onClick={() => setShowDeleteConfirm(true)}
            disabled={isProcessing}
            className="px-3 py-1.5 text-xs bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition-colors disabled:opacity-50"
          >
            Delete
          </button>

          {/* Clear selection */}
          <button
            onClick={onClearSelection}
            disabled={isProcessing}
            className="p-1.5 text-[--color-text-muted] hover:text-[--color-text-primary] transition-colors disabled:opacity-50"
            title="Clear selection"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Delete confirmation */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleBulkDelete}
        title="Delete Tasks"
        message={`Are you sure you want to delete ${count} task${count > 1 ? "s" : ""}? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        isLoading={isProcessing}
      />
    </>
  );
}

function StatusMenu({ onSelect }: { onSelect: (status: TaskStatus) => void }) {
  const statuses: { value: TaskStatus; label: string; color: string }[] = [
    { value: "inbox", label: "Inbox", color: "text-gray-400" },
    { value: "assigned", label: "Assigned", color: "text-yellow-400" },
    { value: "in_progress", label: "In Progress", color: "text-cyan-400" },
    { value: "review", label: "Review", color: "text-purple-400" },
    { value: "done", label: "Done", color: "text-green-400" },
    { value: "blocked", label: "Blocked", color: "text-red-400" },
  ];

  return (
    <div className="absolute bottom-full left-0 mb-2 w-36 bg-[--color-bg-card] border border-[--color-border] rounded-lg shadow-lg overflow-hidden">
      {statuses.map((s) => (
        <button
          key={s.value}
          onClick={() => onSelect(s.value)}
          className={`w-full px-3 py-2 text-left text-xs hover:bg-[--color-bg-muted] transition-colors ${s.color}`}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

function AssignMenu({
  agents,
  onSelect,
}: {
  agents: Agent[];
  onSelect: (agentId: string | null) => void;
}) {
  return (
    <div className="absolute bottom-full left-0 mb-2 w-48 max-h-64 overflow-y-auto bg-[--color-bg-card] border border-[--color-border] rounded-lg shadow-lg">
      <button
        onClick={() => onSelect(null)}
        className="w-full px-3 py-2 text-left text-xs hover:bg-[--color-bg-muted] transition-colors text-[--color-text-muted]"
      >
        Unassign
      </button>
      <div className="border-t border-[--color-border]" />
      {agents.map((agent) => (
        <button
          key={agent.id}
          onClick={() => onSelect(agent.id)}
          className="w-full px-3 py-2 text-left text-xs hover:bg-[--color-bg-muted] transition-colors flex items-center gap-2"
        >
          <span>{agent.avatar_emoji}</span>
          <span>{agent.name}</span>
        </button>
      ))}
    </div>
  );
}

function PriorityMenu({
  onSelect,
}: {
  onSelect: (priority: TaskPriority) => void;
}) {
  const priorities: { value: TaskPriority; label: string; color: string }[] = [
    { value: "urgent", label: "Urgent", color: "text-red-400" },
    { value: "high", label: "High", color: "text-orange-400" },
    { value: "medium", label: "Medium", color: "text-cyan-400" },
    { value: "low", label: "Low", color: "text-gray-400" },
  ];

  return (
    <div className="absolute bottom-full left-0 mb-2 w-32 bg-[--color-bg-card] border border-[--color-border] rounded-lg shadow-lg overflow-hidden">
      {priorities.map((p) => (
        <button
          key={p.value}
          onClick={() => onSelect(p.value)}
          className={`w-full px-3 py-2 text-left text-xs hover:bg-[--color-bg-muted] transition-colors ${p.color}`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
