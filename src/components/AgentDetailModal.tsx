/**
 * Agent Detail Modal
 * Shows detailed information about an agent when clicked in the sidebar
 */

import { useEffect } from "react";
import type { Agent } from "../lib/database.types";
import { formatDateTime } from "../lib/utils";

interface AgentDetailModalProps {
  agent: Agent;
  onClose: () => void;
}

const STATUS_LABELS = {
  active: { label: "WORKING", color: "text-green-500", bgColor: "bg-green-500" },
  blocked: { label: "BLOCKED", color: "text-red-500", bgColor: "bg-red-500" },
  idle: { label: "STANDBY", color: "text-orange-500", bgColor: "bg-orange-500" },
  offline: { label: "OFFLINE", color: "text-gray-500", bgColor: "bg-gray-500" },
} as const;

const LEVEL_LABELS = {
  lead: { label: "Team Lead", color: "bg-yellow-100 text-yellow-800" },
  specialist: { label: "Specialist", color: "bg-blue-100 text-blue-800" },
  intern: { label: "Intern", color: "bg-purple-100 text-purple-800" },
} as const;

export function AgentDetailModal({ agent, onClose }: AgentDetailModalProps) {
  const statusInfo = STATUS_LABELS[agent.status] || STATUS_LABELS.offline;
  const levelInfo = LEVEL_LABELS[agent.level] || LEVEL_LABELS.specialist;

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="agent-modal-title"
    >
      <div
        className="bg-[--color-bg-card] rounded-xl w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[--color-border] flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-[--color-bg-muted] flex items-center justify-center text-3xl">
              {agent.avatar_emoji}
            </div>
            <div>
              <h2 id="agent-modal-title" className="text-xl font-bold text-[--color-text-primary]">
                {agent.name}
              </h2>
              <p className="text-sm text-[--color-text-secondary]">
                {agent.role}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-[--color-bg-muted] rounded-lg transition-colors"
            aria-label="Close agent details"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Status & Level */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${statusInfo.bgColor}`} />
              <span className={`text-sm font-semibold ${statusInfo.color}`}>
                {statusInfo.label}
              </span>
            </div>
            <span className={`px-2 py-1 text-xs font-semibold rounded ${levelInfo.color}`}>
              {levelInfo.label}
            </span>
          </div>

          {/* Specialties */}
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-[--color-text-muted] mb-2">
              SPECIALTIES
            </h3>
            <div className="flex flex-wrap gap-2">
              {agent.specialties.map((specialty) => (
                <span
                  key={specialty}
                  className="px-2 py-1 bg-[--color-tag-blue-bg] text-[--color-tag-blue-text] text-xs font-medium rounded"
                >
                  {specialty}
                </span>
              ))}
            </div>
          </div>

          {/* Description */}
          {agent.description && (
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-[--color-text-muted] mb-2">
                ABOUT
              </h3>
              <p className="text-sm text-[--color-text-secondary] leading-relaxed line-clamp-3">
                {agent.description}
              </p>
            </div>
          )}

          {/* Last Activity */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            {agent.last_heartbeat && (
              <div>
                <span className="text-[--color-text-muted]">Last Heartbeat</span>
                <p className="font-medium text-[--color-text-primary]">
                  {formatDateTime(new Date(agent.last_heartbeat).getTime())}
                </p>
              </div>
            )}
            {agent.current_task_id && (
              <div>
                <span className="text-[--color-text-muted]">Current Task</span>
                <p className="font-medium text-[--color-text-primary]">
                  Working on task...
                </p>
              </div>
            )}
          </div>

          {/* Created Date */}
          <div className="pt-4 border-t border-[--color-border] text-xs text-[--color-text-muted]">
            Agent created {formatDateTime(new Date(agent.created_at).getTime())}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AgentDetailModal;
