/* eslint-disable max-lines */
/**
 * Task Detail Component - TimeFlow-inspired design
 *
 * Features:
 * - Large editable title
 * - Dropdown selectors for status, priority, assignees
 * - Rich text description
 * - Comments section
 * - Save/Cancel footer
 */

import { useState, useEffect, useCallback, useRef } from "react";
import {
  useTaskWithDetails,
  useTaskMutations,
  useAgents,
  useTaskDocuments,
} from "../hooks";
import { messagesApi, type MessageWithAgent } from "../lib/api";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "./Toast";
import { formatRelativeTime } from "../lib/formatters";
import { TaskComments } from "./TaskComments";
import { LazyRichTextEditor } from "./LazyRichTextEditor";
import { LazyMarkdownViewer } from "./LazyMarkdownViewer";
import type { TaskStatus, TaskPriority } from "../lib/database.types";
import { cn } from "../lib/utils";
// Status/Priority constants in TaskMetadataBar
import { TaskMetadataBar } from "./TaskMetadataBar";
import { ConfirmDialog } from "./ConfirmDialog";
import { ScrollButtons } from "./ScrollButtons";
import {
  ArrowLeft,
  Trash2,
  X,
  Calendar,
  Clock,
  FileText,
  ExternalLink,
  Pencil,
  MessageCircle,
  FlaskConical,
} from "lucide-react";

// ============================================================================
// Types
// ============================================================================

interface TaskDetailProps {
  taskId: string;
  onClose: () => void;
}

// ============================================================================
// Status Configuration
// ============================================================================

// Status icons (component-specific, colors from shared constants)
// Status/Priority config now in TaskMetadataBar.tsx

// ============================================================================
// Main Component
// ============================================================================

export function TaskDetail({ taskId, onClose }: TaskDetailProps) {
  // Data fetching
  const {
    data: taskDetails,
    loading: taskLoading,
    refetch,
  } = useTaskWithDetails(taskId);
  const { data: agents } = useAgents();
  const { data: documentsData } = useTaskDocuments(taskId);
  const { updateAsync, deleteAsync } = useTaskMutations();
  const { user } = useAuth();
  const toast = useToast();

  const taskDocuments = documentsData?.documents || [];

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("inbox");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Dropdown states
  // Dropdown state now managed by TaskMetadataBar

  // Delete confirmation
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Scroll ref
  const scrollRef = useRef<HTMLDivElement>(null);

  // Description editing mode
  const [isEditingDescription, setIsEditingDescription] = useState(false);

  // Comments
  const [messages, setMessages] = useState<MessageWithAgent[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);

  // Sync state when task changes
  useEffect(() => {
    if (taskDetails) {
      setTitle(taskDetails.title || "");
      setDescription(taskDetails.description || "");
      setStatus(taskDetails.status);
      setPriority(taskDetails.priority);
      setAssigneeIds(taskDetails.assignee_ids || []);
      setHasUnsavedChanges(false);
    }
  }, [taskDetails]);

  // Load messages
  useEffect(() => {
    if (taskId) {
      setLoadingMessages(true);
      messagesApi
        .listByTask(taskId)
        .then(setMessages)
        .catch((err) => {
          console.error("Failed to load messages:", err);
          setMessages([]);
        })
        .finally(() => setLoadingMessages(false));

      const subscription = messagesApi.subscribeToTask(taskId, (newMessage) => {
        setMessages((prev) => [...prev, newMessage]);
      });

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [taskId]);

  // Handle Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // Handle field change
  const handleFieldChange = useCallback(
    <T,>(setter: (v: T) => void, value: T) => {
      setter(value);
      setHasUnsavedChanges(true);
    },
    [],
  );

  // Toggle assignee
  const toggleAssignee = useCallback((agentId: string) => {
    setAssigneeIds((prev) => {
      const next = prev.includes(agentId)
        ? prev.filter((id) => id !== agentId)
        : [...prev, agentId];
      setHasUnsavedChanges(true);
      return next;
    });
  }, []);

  // Handle save
  const handleSave = useCallback(async () => {
    if (!title.trim()) {
      toast.error("Title required", "Please enter a task title");
      return;
    }

    setIsSaving(true);
    try {
      await updateAsync({
        id: taskId,
        updates: {
          title: title.trim(),
          description: description.trim() || null,
          status,
          priority,
          assignee_ids: assigneeIds,
        },
      });
      setHasUnsavedChanges(false);
      toast.success("Task Updated", "Changes saved successfully");
      refetch();
    } catch (error) {
      console.error("Failed to update task:", error);
      toast.error("Failed to save", "Please try again");
    } finally {
      setIsSaving(false);
    }
  }, [
    title,
    description,
    status,
    priority,
    assigneeIds,
    taskId,
    updateAsync,
    refetch,
    toast,
  ]);

  // Handle delete
  const handleDelete = useCallback(async () => {
    setIsDeleting(true);
    try {
      await deleteAsync(taskId);
      toast.success("Task Deleted", "Task has been removed");
      onClose();
    } catch (error) {
      console.error("Failed to delete task:", error);
      toast.error("Failed to delete", "Please try again");
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  }, [taskId, deleteAsync, onClose, toast]);

  // Handle comment submit
  const handleMessageSent = useCallback(() => {
    // Refresh messages after posting
    messagesApi.listByTask(taskId).then(setMessages).catch(() => {});
    toast.success("Comment added");
  }, [taskId, toast]);

  // Loading state
  if (taskLoading || !taskDetails) {
    return <TaskDetailSkeleton onClose={onClose} />;
  }

  // Status/priority/assignee display now handled by TaskMetadataBar

  return (
    <div
      className="fixed inset-0 bg-black/70 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-base-900 rounded-t-2xl sm:rounded-2xl border border-base-700 shadow-2xl w-full sm:max-w-2xl max-h-[95vh] sm:max-h-[90vh] flex flex-col overflow-hidden relative">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-base-700 bg-base-800">
          <button
            onClick={onClose}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-base-400 hover:text-base-200 hover:bg-base-700 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline">Back</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-base-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline">Delete</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-base-400 hover:text-base-200 hover:bg-base-700 transition-colors sm:hidden"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto min-w-0" ref={scrollRef}>
          <div className="p-4 sm:p-6 space-y-5 min-w-0">
            {/* Title - Large editable */}
            <input
              type="text"
              value={title}
              onChange={(e) => handleFieldChange(setTitle, e.target.value)}
              placeholder="Task title..."
              className="w-full text-xl sm:text-2xl font-bold bg-transparent text-base-100 placeholder:text-base-600 outline-none border-none"
            />

            {/* Meta row: Status + Priority + Assignees */}
            <TaskMetadataBar
              status={status}
              priority={priority}
              assigneeIds={assigneeIds}
              agents={agents ?? undefined}
              onStatusChange={(s) => handleFieldChange(setStatus, s)}
              onPriorityChange={(p) => handleFieldChange(setPriority, p)}
              onToggleAssignee={toggleAssignee}
            />

            {/* Timestamps */}
            <div className="flex items-center gap-4 text-xs text-base-500">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Created {formatRelativeTime(taskDetails.created_at)}
              </span>
              {taskDetails.updated_at !== taskDetails.created_at && (
                <>
                  <span className="w-1 h-1 rounded-full bg-base-600" />
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    Updated {formatRelativeTime(taskDetails.updated_at)}
                  </span>
                </>
              )}
            </div>

            {/* Description */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm text-base-500">
                  Description
                </label>
                {!isEditingDescription && (
                  <button
                    type="button"
                    onClick={() => setIsEditingDescription(true)}
                    className="flex items-center gap-1.5 text-xs text-base-500 hover:text-accent-400 transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit
                  </button>
                )}
              </div>

              {isEditingDescription ? (
                <div className="space-y-2">
                  <div className="bg-base-950 border border-base-800 rounded-lg overflow-hidden">
                    <LazyRichTextEditor
                      value={description}
                      onChange={(val) => handleFieldChange(setDescription, val)}
                      placeholder="Add a description..."
                      minHeight="120px"
                      maxHeight="300px"
                      ariaLabel="Task description editor"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setIsEditingDescription(false)}
                      className="text-xs text-base-500 hover:text-base-300 transition-colors px-3 py-1.5"
                    >
                      Done editing
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => setIsEditingDescription(true)}
                  className={cn(
                    "bg-base-950 border border-base-800 rounded-lg p-4 min-h-[80px] cursor-pointer",
                    "hover:border-base-700 transition-colors group",
                  )}
                >
                  {description ? (
                    <div className="prose prose-invert prose-sm max-w-none">
                      <LazyMarkdownViewer content={description} />
                    </div>
                  ) : (
                    <p className="text-base-500 text-sm italic group-hover:text-base-400 transition-colors">
                      Click to add a description...
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Tags */}
            {taskDetails.tags && taskDetails.tags.length > 0 && (
              <div>
                <label className="block text-sm text-base-500 mb-2">Tags</label>
                <div className="flex flex-wrap gap-2">
                  {taskDetails.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 text-xs font-medium rounded-md bg-base-800 text-base-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Planning Spec (shown when task has been through planning) */}
            {taskDetails.planning_spec && (
              <div className="border-t border-base-800 pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <MessageCircle className="w-5 h-5 text-cyan-500" />
                  <h3 className="text-lg font-semibold text-base-100">
                    Planning Spec
                  </h3>
                  {taskDetails.planning_complete && (
                    <span className="px-2 py-0.5 text-xs font-medium rounded bg-green-500/20 text-green-400">
                      ✓ Locked
                    </span>
                  )}
                </div>
                <div className="bg-base-800/50 rounded-lg p-4 space-y-3 text-sm">
                  {taskDetails.planning_spec.summary && (
                    <div>
                      <label className="text-base-500 text-xs uppercase tracking-wider">
                        Summary
                      </label>
                      <p className="text-base-200 mt-1">
                        {taskDetails.planning_spec.summary}
                      </p>
                    </div>
                  )}
                  {taskDetails.planning_spec.scope &&
                    taskDetails.planning_spec.scope.length > 0 && (
                      <div>
                        <label className="text-base-500 text-xs uppercase tracking-wider">
                          Scope
                        </label>
                        <ul className="list-disc list-inside text-base-300 mt-1 space-y-1">
                          {taskDetails.planning_spec.scope.map(
                            (item: string, i: number) => (
                              <li key={i}>{item}</li>
                            ),
                          )}
                        </ul>
                      </div>
                    )}
                  {taskDetails.planning_spec.success_criteria &&
                    taskDetails.planning_spec.success_criteria.length > 0 && (
                      <div>
                        <label className="text-base-500 text-xs uppercase tracking-wider">
                          Success Criteria
                        </label>
                        <ul className="list-disc list-inside text-base-300 mt-1 space-y-1">
                          {taskDetails.planning_spec.success_criteria.map(
                            (item: string, i: number) => (
                              <li key={i}>{item}</li>
                            ),
                          )}
                        </ul>
                      </div>
                    )}
                </div>
              </div>
            )}

            {/* Test Attempts (shown when task is being tested or has been reworked) */}
            {taskDetails.test_attempts !== undefined &&
              taskDetails.test_attempts > 0 && (
                <div className="border-t border-base-800 pt-6">
                  <div className="flex items-center gap-3 mb-4">
                    <FlaskConical className="w-5 h-5 text-yellow-500" />
                    <h3 className="text-lg font-semibold text-base-100">
                      Testing Status
                    </h3>
                  </div>
                  <div className="bg-base-800/50 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-base-300">
                        Test Attempts
                      </span>
                      <span
                        className={cn(
                          "px-2 py-0.5 text-xs font-medium rounded",
                          taskDetails.test_attempts >=
                            (taskDetails.max_test_attempts || 3)
                            ? "bg-red-500/20 text-red-400"
                            : "bg-yellow-500/20 text-yellow-400",
                        )}
                      >
                        {taskDetails.test_attempts} /{" "}
                        {taskDetails.max_test_attempts || 3}
                      </span>
                    </div>
                    {taskDetails.test_attempts >=
                      (taskDetails.max_test_attempts || 3) && (
                      <p className="text-xs text-red-400 mt-2">
                        ⚠️ Max attempts reached. Task needs human intervention.
                      </p>
                    )}
                  </div>
                </div>
              )}

            {/* Documents Section */}
            {taskDocuments.length > 0 && (
              <div className="border-t border-base-800 pt-6">
                <div className="flex items-center gap-3 mb-4">
                  <FileText className="w-5 h-5 text-accent-500" />
                  <h3 className="text-lg font-semibold text-base-100">
                    Related Documents ({taskDocuments.length})
                  </h3>
                </div>
                <div className="space-y-2">
                  {taskDocuments.map((doc) => (
                    <a
                      key={doc.id}
                      href={`/documents?doc=${doc.id}`}
                      className="flex items-center gap-3 p-3 bg-base-800/50 hover:bg-base-800 rounded-lg transition-colors group"
                    >
                      <span className="text-lg">
                        {doc.type === "deliverable"
                          ? "📦"
                          : doc.type === "research"
                            ? "🔬"
                            : doc.type === "protocol"
                              ? "📋"
                              : "📄"}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-base-200 truncate group-hover:text-accent-400 transition-colors">
                          {doc.title}
                        </div>
                        <div className="text-xs text-base-500 flex items-center gap-2">
                          {doc.agents && (
                            <span>
                              {doc.agents.avatar_emoji} {doc.agents.name}
                            </span>
                          )}
                          <span>•</span>
                          <span>{formatRelativeTime(doc.updated_at)}</span>
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-base-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Comments Section */}
            <TaskComments
              taskId={taskId}
              messages={messages}
              loading={loadingMessages}
              user={user}
              onMessageSent={handleMessageSent}
            />
          </div>
        </div>

        {/* Scroll navigation */}
        <ScrollButtons scrollRef={scrollRef} className="absolute left-3 sm:right-3 sm:left-auto bottom-20" />

        {/* Footer - Save button */}
        <div className="px-4 sm:px-6 py-4 border-t border-base-700 bg-base-800 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-base-400 hover:text-base-200 transition-colors min-h-[44px]"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!title.trim() || !hasUnsavedChanges || isSaving}
            className="px-6 py-2.5 bg-accent-500 text-base-950 font-medium rounded-lg hover:bg-accent-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] flex items-center gap-2"
          >
            {isSaving && (
              <span className="w-4 h-4 border-2 border-base-950 border-t-transparent rounded-full animate-spin" />
            )}
            {hasUnsavedChanges ? "Save Changes" : "Saved"}
          </button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
        title="Delete Task"
        message={`Are you sure you want to delete "${taskDetails.title}"? This action cannot be undone.`}
        confirmText={isDeleting ? "Deleting..." : "Delete"}
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}

// ============================================================================
// Sub-components
// ============================================================================

function TaskDetailSkeleton({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="bg-base-900 rounded-2xl border border-base-700 w-full max-w-2xl p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-base-800 rounded-lg w-3/4" />
          <div className="flex gap-3">
            <div className="h-9 bg-base-800 rounded-lg w-28" />
            <div className="h-9 bg-base-800 rounded-lg w-24" />
            <div className="h-9 bg-base-800 rounded-lg w-32" />
          </div>
          <div className="h-4 bg-base-800 rounded w-1/3" />
          <div className="h-32 bg-base-800 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export default TaskDetail;
