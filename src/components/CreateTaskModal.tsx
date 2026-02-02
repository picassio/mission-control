/**
 * Modal for creating new tasks.
 */

import { useState, useEffect, FormEvent } from "react";
import { useAgents, useTaskMutations, useAuth } from "../hooks";
import { useToast } from "./Toast";
import { TaskTemplates } from "./TaskTemplates";
import type { TaskPriority } from "../lib/database.types";
import { Spinner } from "./LoadingStates";

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateTaskModal({ isOpen, onClose }: CreateTaskModalProps) {
  const { user } = useAuth();
  const { data: agents } = useAgents();
  const { createAsync, loading: isCreating } = useTaskMutations();
  const toast = useToast();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [tags, setTags] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);

  const handleApplyTemplate = (template: {
    title: string;
    description: string;
    priority: TaskPriority;
    tags: string[];
  }) => {
    setTitle(template.title);
    setDescription(template.description);
    setPriority(template.priority);
    setTags(template.tags.join(", "));
  };

  // Handle Escape key to close modal
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Title is required");
      return;
    }

    try {
      await createAsync({
        title: title.trim(),
        description: description.trim() || null,
        priority,
        assignee_ids: assigneeIds,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        creator_id: user?.id || null,
        status: assigneeIds.length > 0 ? "assigned" : "inbox",
      });

      // Show success toast
      toast.success(
        "Task created",
        `"${title.trim()}" has been added to the queue`,
      );

      // Reset form and close
      setTitle("");
      setDescription("");
      setPriority("medium");
      setAssigneeIds([]);
      setTags("");
      onClose();

      // Force page data refresh (workaround for realtime subscription issue)
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("task-created"));
      }, 100);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to create task";
      setError(errorMessage);
      toast.error("Failed to create task", errorMessage);
    }
  };

  const handleAssigneeToggle = (agentId: string) => {
    setAssigneeIds((prev) =>
      prev.includes(agentId)
        ? prev.filter((id) => id !== agentId)
        : [...prev, agentId],
    );
  };

  return (
    <div
      className="fixed inset-0 modal-backdrop flex items-center justify-center p-4 z-50"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-task-title"
    >
      <div
        className="modal-content w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header flex items-center justify-between">
          <div>
            <h2 id="create-task-title" className="section-title text-sm">
              NEW MISSION
            </h2>
            <span className="tactical-label text-[8px] opacity-60">
              CREATE TASK ENTRY
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTemplates(true)}
              className="btn-secondary px-3 py-1.5 text-xs"
              title="Use a template"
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
                  d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z"
                />
              </svg>
              Templates
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[--color-text-muted] hover:text-[--color-text-primary] hover:bg-[--color-bg-muted] transition-all"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Templates Modal */}
        <TaskTemplates
          isOpen={showTemplates}
          onClose={() => setShowTemplates(false)}
          onSelectTemplate={handleApplyTemplate}
        />

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Error */}
          {error && (
            <div
              className="bg-[rgba(217,112,112,0.1)] border border-[rgba(217,112,112,0.3)] text-[--color-accent-danger] px-4 py-3 rounded-lg text-sm"
              style={{ fontFamily: "var(--font-body)" }}
            >
              {error}
            </div>
          )}

          {/* Title */}
          <div>
            <label
              className="block text-sm font-medium mb-2 text-[--color-text-primary]"
              style={{ fontFamily: "var(--font-body)" }}
            >
              Title <span className="text-[--color-accent-danger]">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter task title"
              required
              className="input"
            />
          </div>

          {/* Description */}
          <div>
            <label
              className="block text-sm font-medium mb-2 text-[--color-text-primary]"
              style={{ fontFamily: "var(--font-body)" }}
            >
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter task description"
              rows={3}
              className="input resize-none"
            />
          </div>

          {/* Priority */}
          <div>
            <label
              className="block text-sm font-medium mb-2 text-[--color-text-primary]"
              style={{ fontFamily: "var(--font-body)" }}
            >
              Priority
            </label>
            <div className="flex gap-2">
              {(["low", "medium", "high", "urgent"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`px-4 py-2 rounded-lg text-sm capitalize transition-all font-medium
                    ${
                      priority === p
                        ? "bg-[--color-accent-primary] text-[--color-bg-main]"
                        : "bg-[--color-bg-muted] text-[--color-text-secondary] hover:bg-[--color-bg-hover] border border-[--color-border]"
                    }`}
                  style={{
                    fontFamily: "var(--font-body)",
                    boxShadow: priority === p ? "var(--glow-primary)" : "none",
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Assignees */}
          <div>
            <label
              className="block text-sm font-medium mb-2 text-[--color-text-primary]"
              style={{ fontFamily: "var(--font-body)" }}
            >
              Assign to
            </label>
            <div className="flex flex-wrap gap-2">
              {agents?.map((agent) => (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => handleAssigneeToggle(agent.id)}
                  className={`px-3 py-2 rounded-xl text-sm flex items-center gap-2 transition-all
                    ${
                      assigneeIds.includes(agent.id)
                        ? "bg-[--color-accent-primary] text-[--color-bg-main]"
                        : "bg-[--color-bg-muted] text-[--color-text-secondary] hover:bg-[--color-bg-hover] border border-[--color-border]"
                    }`}
                  style={{
                    fontFamily: "var(--font-body)",
                    boxShadow: assigneeIds.includes(agent.id)
                      ? "var(--glow-primary)"
                      : "none",
                  }}
                >
                  <span>{agent.avatar_emoji}</span>
                  <span>{agent.name}</span>
                </button>
              ))}
              {!agents?.length && (
                <span
                  className="text-sm text-[--color-text-muted]"
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  No agents available
                </span>
              )}
            </div>
          </div>

          {/* Tags */}
          <div>
            <label
              className="block text-sm font-medium mb-2 text-[--color-text-primary]"
              style={{ fontFamily: "var(--font-body)" }}
            >
              Tags
            </label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="bug, feature, urgent (comma separated)"
              className="input"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 justify-end pt-4 border-t border-[--color-border] mt-6">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={isCreating} className="btn-primary">
              {isCreating ? (
                <>
                  <Spinner size="sm" />
                  Creating...
                </>
              ) : (
                "Create Task"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateTaskModal;
