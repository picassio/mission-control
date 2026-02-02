/**
 * Modal for creating new tasks — Premium design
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

const PRIORITIES: { value: TaskPriority; label: string; color: string; description: string }[] = [
  { value: "low", label: "Low", color: "gray", description: "Can wait" },
  { value: "medium", label: "Medium", color: "blue", description: "Normal priority" },
  { value: "high", label: "High", color: "orange", description: "Important" },
  { value: "urgent", label: "Urgent", color: "red", description: "Critical" },
];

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
        "Task Created",
        `"${title.trim()}" has been added to the queue`,
      );

      // Reset form and close
      setTitle("");
      setDescription("");
      setPriority("medium");
      setAssigneeIds([]);
      setTags("");
      onClose();

      // Force page data refresh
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
        className="modal-content w-full max-w-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[--color-accent-primary] flex items-center justify-center shadow-lg shadow-[--color-accent-primary]/30">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </div>
            <div>
              <h2 id="create-task-title" className="modal-title">
                New Mission
              </h2>
              <p className="text-xs text-[--color-text-muted] mt-0.5">
                Create a new task for your team
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTemplates(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-[--color-text-secondary] hover:text-[--color-text-primary] hover:bg-[--color-bg-hover] transition-all"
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
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[--color-text-muted] hover:text-[--color-text-primary] hover:bg-[--color-bg-hover] transition-all"
            >
              <svg
                width="18"
                height="18"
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
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Error */}
          {error && (
            <div className="bg-[--color-tag-red-bg] border border-[--color-accent-danger]/30 text-[--color-accent-danger] px-4 py-3 rounded-xl text-sm flex items-center gap-3 animate-fade-in">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/>
                <path d="M12 8v4M12 16h.01"/>
              </svg>
              {error}
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-bold text-[--color-text-secondary] uppercase tracking-wider mb-2">
              Title <span className="text-[--color-accent-danger]">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be done?"
              required
              className="input"
              autoFocus
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-[--color-text-secondary] uppercase tracking-wider mb-2">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add details about this task..."
              rows={3}
              className="input resize-none"
            />
          </div>

          {/* Priority */}
          <div>
            <label className="block text-xs font-bold text-[--color-text-secondary] uppercase tracking-wider mb-3">
              Priority
            </label>
            <div className="grid grid-cols-4 gap-2">
              {PRIORITIES.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPriority(p.value)}
                  className={`relative flex flex-col items-center gap-1.5 p-3 rounded-xl text-sm font-semibold transition-all ${
                    priority === p.value
                      ? "bg-[--color-accent-primary] text-white shadow-lg shadow-[--color-accent-primary]/30"
                      : "bg-[--color-bg-muted] text-[--color-text-secondary] hover:text-[--color-text-primary] hover:bg-[--color-bg-hover] border border-[--color-border]"
                  }`}
                >
                  <span className="text-lg">
                    {p.value === "low" && "○"}
                    {p.value === "medium" && "◐"}
                    {p.value === "high" && "●"}
                    {p.value === "urgent" && "⚡"}
                  </span>
                  <span className="text-xs">{p.label}</span>
                  {priority === p.value && (
                    <span className="absolute -top-1 -right-1 w-3 h-3 bg-white rounded-full flex items-center justify-center">
                      <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" className="text-[--color-accent-primary]">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Assignees */}
          <div>
            <label className="block text-xs font-bold text-[--color-text-secondary] uppercase tracking-wider mb-3">
              Assign To
            </label>
            <div className="flex flex-wrap gap-2">
              {agents?.map((agent) => (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => handleAssigneeToggle(agent.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                    assigneeIds.includes(agent.id)
                      ? "bg-[--color-accent-primary] text-white shadow-lg shadow-[--color-accent-primary]/30"
                      : "bg-[--color-bg-muted] text-[--color-text-secondary] hover:text-[--color-text-primary] hover:bg-[--color-bg-hover] border border-[--color-border]"
                  }`}
                >
                  <span className="text-base">{agent.avatar_emoji}</span>
                  <span>{agent.name}</span>
                  {assigneeIds.includes(agent.id) && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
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
            <label className="block text-xs font-bold text-[--color-text-secondary] uppercase tracking-wider mb-2">
              Tags
            </label>
            <div className="relative">
              <svg 
                className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[--color-text-muted]"
                fill="none" 
                viewBox="0 0 24 24" 
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
              </svg>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="bug, feature, urgent (comma separated)"
                className="input pl-12"
              />
            </div>
            <p className="text-xs text-[--color-text-muted] mt-2">
              Separate tags with commas to organize tasks
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-3 justify-end pt-4 border-t border-[--color-border]">
            <button 
              type="button" 
              onClick={onClose} 
              className="px-5 py-2.5 rounded-xl font-semibold text-[--color-text-secondary] hover:text-[--color-text-primary] hover:bg-[--color-bg-hover] transition-all"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              disabled={isCreating} 
              className="btn-primary px-6 py-2.5 rounded-xl"
            >
              {isCreating ? (
                <span className="flex items-center gap-2">
                  <Spinner size="sm" />
                  <span>Creating...</span>
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  Create Task
                </span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateTaskModal;
