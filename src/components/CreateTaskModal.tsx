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
      className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-task-title"
    >
      <div
        className="bg-[--color-bg-card] rounded-lg border border-[--color-border] w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[--color-border]">
          <h2 id="create-task-title" className="text-lg font-semibold">
            Create New Task
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTemplates(true)}
              className="px-3 py-1.5 text-xs bg-[--color-bg-muted] hover:bg-[--color-border] rounded-lg transition-colors flex items-center gap-1.5"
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
              className="text-[--color-text-muted] hover:text-[--color-text-primary] transition-colors p-1"
            >
              ✕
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
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Error */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-md text-sm">
              {error}
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter task title"
              required
              className="w-full px-3 py-2 bg-[--color-bg-main] border border-[--color-border] rounded-md
                       text-[--color-text-primary] placeholder-[--color-text-muted]
                       focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter task description"
              rows={3}
              className="w-full px-3 py-2 bg-[--color-bg-main] border border-[--color-border] rounded-md
                       text-[--color-text-primary] placeholder-[--color-text-muted]
                       focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          {/* Priority */}
          <div>
            <label className="block text-sm font-medium mb-1">Priority</label>
            <div className="flex gap-2">
              {(["low", "medium", "high", "urgent"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`px-3 py-1 rounded-md text-sm capitalize transition-colors
                    ${
                      priority === p
                        ? "bg-blue-600 text-white"
                        : "bg-[--color-bg-main] text-[--color-text-secondary] hover:bg-[--color-border]"
                    }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Assignees */}
          <div>
            <label className="block text-sm font-medium mb-1">Assign to</label>
            <div className="flex flex-wrap gap-2">
              {agents?.map((agent) => (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => handleAssigneeToggle(agent.id)}
                  className={`px-3 py-1 rounded-full text-sm flex items-center gap-1 transition-colors
                    ${
                      assigneeIds.includes(agent.id)
                        ? "bg-blue-600 text-white"
                        : "bg-[--color-bg-main] text-[--color-text-secondary] hover:bg-[--color-border]"
                    }`}
                >
                  <span>{agent.avatar_emoji}</span>
                  <span>{agent.name}</span>
                </button>
              ))}
              {!agents?.length && (
                <span className="text-sm text-[--color-text-muted]">
                  No agents available
                </span>
              )}
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="block text-sm font-medium mb-1">Tags</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="bug, feature, urgent (comma separated)"
              className="w-full px-3 py-2 bg-[--color-bg-main] border border-[--color-border] rounded-md
                       text-[--color-text-primary] placeholder-[--color-text-muted]
                       focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-[--color-text-secondary] hover:text-[--color-text-primary] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 
                       disabled:bg-blue-400 transition-colors flex items-center gap-2"
            >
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
