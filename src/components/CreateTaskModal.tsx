/**
 * Modal for creating new tasks — Premium design
 * 
 * Uses the base Modal component with mobile slide-up behavior.
 * Description field uses RichTextEditor for formatting.
 */

import { useState, useEffect, FormEvent } from "react";
import { Plus, FileText, Tag, AlertCircle, Check } from "lucide-react";
import { useAgents, useTaskMutations, useAuth } from "../hooks";
import { useToast } from "./Toast";
import { TaskTemplates } from "./TaskTemplates";
import { Modal } from "./Modal";
import { LazyRichTextEditor } from "./LazyRichTextEditor";
import { cn } from "../lib/utils";
import type { TaskPriority } from "../lib/database.types";
import { Spinner } from "./LoadingStates";

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PRIORITIES: { value: TaskPriority; label: string; icon: string; description: string }[] = [
  { value: "low", label: "Low", icon: "○", description: "Can wait" },
  { value: "medium", label: "Medium", icon: "◐", description: "Normal" },
  { value: "high", label: "High", icon: "●", description: "Important" },
  { value: "urgent", label: "Urgent", icon: "⚡", description: "Critical" },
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
  const [startPlanning, setStartPlanning] = useState(false);
  const [skipTesting, setSkipTesting] = useState(false);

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

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setTitle("");
      setDescription("");
      setPriority("medium");
      setAssigneeIds([]);
      setTags("");
      setError(null);
      setStartPlanning(false);
      setSkipTesting(false);
    }
  }, [isOpen]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Title is required");
      return;
    }

    try {
      // Determine initial status
      let status: "inbox" | "planning" | "assigned" = "inbox";
      if (startPlanning) {
        status = "planning";
      } else if (assigneeIds.length > 0) {
        status = "assigned";
      }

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
        status,
        skip_testing: skipTesting,
      });

      // Show success toast
      toast.success(
        "Task Created",
        `"${title.trim()}" has been added to the queue`,
      );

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
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="New Mission"
        size="lg"
        footer={
          <>
            <button 
              type="button" 
              onClick={onClose} 
              className="btn btn-ghost"
              disabled={isCreating}
            >
              Cancel
            </button>
            <button 
              type="submit"
              form="create-task-form"
              disabled={isCreating} 
              className="btn btn-primary"
            >
              {isCreating ? (
                <span className="flex items-center gap-2">
                  <Spinner size="sm" />
                  Creating...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  Create Task
                </span>
              )}
            </button>
          </>
        }
      >
        {/* Templates Button */}
        <div className="flex justify-end mb-4 -mt-2">
          <button
            type="button"
            onClick={() => setShowTemplates(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          >
            <FileText className="w-4 h-4" />
            Templates
          </button>
        </div>

        {/* Form */}
        <form id="create-task-form" onSubmit={handleSubmit} className="space-y-5">
          {/* Error */}
          {error && (
            <div className="toast toast-error animate-fade-in">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              Title <span className="text-error-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be done?"
              required
              className="input w-full"
              autoFocus
            />
          </div>

          {/* Description */}
          <div>
            <label 
              id="description-label"
              className="block text-sm font-medium text-text-secondary mb-1.5"
            >
              Description
            </label>
            <LazyRichTextEditor
              value={description}
              onChange={setDescription}
              placeholder="Add details about this task..."
              minHeight="100px"
              maxHeight="200px"
              ariaLabel="Task description"
              ariaDescribedBy="description-label"
            />
          </div>

          {/* Priority */}
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">
              Priority
            </label>
            <div className="grid grid-cols-4 gap-2">
              {PRIORITIES.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPriority(p.value)}
                  className={cn(
                    "relative flex flex-col items-center gap-1 p-3 rounded-xl text-sm font-medium transition-all",
                    priority === p.value
                      ? "bg-accent-500 text-white shadow-lg shadow-accent-500/30"
                      : "bg-bg-muted text-text-secondary hover:text-text-primary hover:bg-bg-hover border border-border"
                  )}
                >
                  <span className="text-lg">{p.icon}</span>
                  <span className="text-xs">{p.label}</span>
                  {priority === p.value && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-white rounded-full flex items-center justify-center">
                      <Check className="w-3 h-3 text-accent-500" strokeWidth={3} />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Assignees */}
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">
              Assign To
            </label>
            <div className="flex flex-wrap gap-2">
              {agents?.map((agent) => (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => handleAssigneeToggle(agent.id)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all",
                    assigneeIds.includes(agent.id)
                      ? "bg-accent-500 text-white shadow-lg shadow-accent-500/30"
                      : "bg-bg-muted text-text-secondary hover:text-text-primary hover:bg-bg-hover border border-border"
                  )}
                >
                  <span className="text-base">{agent.avatar_emoji}</span>
                  <span>{agent.name}</span>
                  {assigneeIds.includes(agent.id) && (
                    <Check className="w-4 h-4" strokeWidth={3} />
                  )}
                </button>
              ))}
              {!agents?.length && (
                <span className="text-sm text-text-muted">
                  No agents available
                </span>
              )}
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              Tags
            </label>
            <div className="relative">
              <Tag className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="bug, feature, urgent (comma separated)"
                className="input w-full pl-11"
              />
            </div>
            <p className="text-xs text-text-muted mt-1.5">
              Separate tags with commas to organize tasks
            </p>
          </div>

          {/* Workflow Options */}
          <div className="border-t border-border pt-4 space-y-3">
            <label className="block text-sm font-medium text-text-secondary">
              Workflow Options
            </label>
            
            {/* Start Planning checkbox */}
            <label className="flex items-start gap-3 p-3 rounded-lg bg-bg-muted border border-border hover:border-accent-500/50 cursor-pointer transition-all">
              <input
                type="checkbox"
                checked={startPlanning}
                onChange={(e) => setStartPlanning(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-border text-accent-500 focus:ring-accent-500"
              />
              <div>
                <span className="text-sm font-medium text-text-primary">🎯 Start with Planning</span>
                <p className="text-xs text-text-muted mt-0.5">
                  Jarvis will ask clarifying questions to define scope before work begins
                </p>
              </div>
            </label>

            {/* Skip Testing checkbox */}
            <label className="flex items-start gap-3 p-3 rounded-lg bg-bg-muted border border-border hover:border-accent-500/50 cursor-pointer transition-all">
              <input
                type="checkbox"
                checked={skipTesting}
                onChange={(e) => setSkipTesting(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-border text-accent-500 focus:ring-accent-500"
              />
              <div>
                <span className="text-sm font-medium text-text-primary">⚡ Skip Testing</span>
                <p className="text-xs text-text-muted mt-0.5">
                  Go directly to human review (for simple/urgent tasks)
                </p>
              </div>
            </label>
          </div>
        </form>
      </Modal>

      {/* Templates Modal */}
      <TaskTemplates
        isOpen={showTemplates}
        onClose={() => setShowTemplates(false)}
        onSelectTemplate={handleApplyTemplate}
      />
    </>
  );
}

export default CreateTaskModal;
