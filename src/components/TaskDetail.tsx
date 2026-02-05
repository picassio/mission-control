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

import { useState, useEffect, useRef, useCallback } from "react";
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
import { MentionInput } from "./MentionInput";
import { LazyRichTextEditor } from "./LazyRichTextEditor";
import { LazyMarkdownViewer } from "./LazyMarkdownViewer";
import type { TaskStatus, TaskPriority } from "../lib/database.types";
import { cn } from "../lib/utils";
import {
  ArrowLeft,
  Trash2,
  X,
  ChevronDown,
  Check,
  MessageSquare,
  Calendar,
  Clock,
  Send,
  Loader2,
  Users,
  Zap,
  Inbox,
  UserCheck,
  Eye,
  CheckCircle2,
  AlertCircle,
  Archive,
  Flame,
  Minus,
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

const STATUS_CONFIG: Record<
  TaskStatus,
  { label: string; color: string; icon: typeof Inbox }
> = {
  inbox: { label: "Inbox", color: "#6b7280", icon: Inbox },
  planning: { label: "Planning", color: "#06b6d4", icon: MessageCircle },
  assigned: { label: "Assigned", color: "#f59e0b", icon: UserCheck },
  in_progress: { label: "In Progress", color: "#3b82f6", icon: Zap },
  blocked: { label: "Blocked", color: "#ef4444", icon: AlertCircle },
  testing: { label: "Testing", color: "#eab308", icon: FlaskConical },
  review: { label: "Review", color: "#a855f7", icon: Eye },
  done: { label: "Done", color: "#10b981", icon: CheckCircle2 },
  archived: { label: "Archived", color: "#64748b", icon: Archive },
};

// ============================================================================
// Priority Configuration
// ============================================================================

const PRIORITY_CONFIG: Record<
  TaskPriority,
  { label: string; color: string; icon: typeof Flame | typeof Minus | null }
> = {
  urgent: { label: "Urgent", color: "text-rose-500", icon: Flame },
  high: { label: "High", color: "text-orange-500", icon: Flame },
  medium: { label: "Medium", color: "text-amber-500", icon: Minus },
  low: { label: "Low", color: "text-base-500", icon: null },
};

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
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [priorityDropdownOpen, setPriorityDropdownOpen] = useState(false);
  const [assigneeDropdownOpen, setAssigneeDropdownOpen] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);
  const priorityRef = useRef<HTMLDivElement>(null);
  const assigneeRef = useRef<HTMLDivElement>(null);

  // Delete confirmation
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Description editing mode
  const [isEditingDescription, setIsEditingDescription] = useState(false);

  // Comments
  const [messages, setMessages] = useState<MessageWithAgent[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  // Close dropdowns when clicking outside
  useEffect(() => {
    const anyOpen =
      statusDropdownOpen || priorityDropdownOpen || assigneeDropdownOpen;
    if (!anyOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        statusDropdownOpen &&
        statusRef.current &&
        !statusRef.current.contains(event.target as Node)
      ) {
        setStatusDropdownOpen(false);
      }
      if (
        priorityDropdownOpen &&
        priorityRef.current &&
        !priorityRef.current.contains(event.target as Node)
      ) {
        setPriorityDropdownOpen(false);
      }
      if (
        assigneeDropdownOpen &&
        assigneeRef.current &&
        !assigneeRef.current.contains(event.target as Node)
      ) {
        setAssigneeDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [statusDropdownOpen, priorityDropdownOpen, assigneeDropdownOpen]);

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
  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !user) return;

    setIsSubmitting(true);
    try {
      const mentionRegex = /@(\w+)/g;
      const mentionNames: string[] = [];
      let match;
      while ((match = mentionRegex.exec(newComment)) !== null) {
        mentionNames.push(match[1]);
      }

      const mentionedAgents =
        agents?.filter((a) =>
          mentionNames.some(
            (name: string) => a.name.toLowerCase() === name.toLowerCase(),
          ),
        ) || [];

      await messagesApi.send({
        task_id: taskId,
        from_user_id: user.id,
        content: newComment.trim(),
        mentions: mentionedAgents.map((a) => a.id),
      });
      setNewComment("");
      toast.success("Comment added");
    } catch (error) {
      console.error("Failed to post comment:", error);
      toast.error("Failed to post comment", "Please try again");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Loading state
  if (taskLoading || !taskDetails) {
    return <TaskDetailSkeleton onClose={onClose} />;
  }

  const selectedAssignees =
    agents?.filter((a) => assigneeIds.includes(a.id)) || [];
  const statusConfig = STATUS_CONFIG[status];
  const priorityConfig = PRIORITY_CONFIG[priority];

  return (
    <div
      className="fixed inset-0 bg-black/70 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-base-900 rounded-t-2xl sm:rounded-2xl border border-base-700 shadow-2xl w-full sm:max-w-2xl max-h-[95vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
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
        <div className="flex-1 overflow-y-auto">
          <div className="p-4 sm:p-6 space-y-5">
            {/* Title - Large editable */}
            <input
              type="text"
              value={title}
              onChange={(e) => handleFieldChange(setTitle, e.target.value)}
              placeholder="Task title..."
              className="w-full text-xl sm:text-2xl font-bold bg-transparent text-base-100 placeholder:text-base-600 outline-none border-none"
            />

            {/* Meta row: Status + Priority + Assignees */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Status dropdown */}
              <div className="relative" ref={statusRef}>
                <button
                  type="button"
                  onClick={() => setStatusDropdownOpen(!statusDropdownOpen)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 bg-base-800 border rounded-lg text-sm transition-all duration-150",
                    statusDropdownOpen
                      ? "ring-2 ring-accent-500/20 border-accent-500"
                      : "border-base-700 hover:border-base-600",
                  )}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: statusConfig.color }}
                  />
                  <span className="text-base-200">{statusConfig.label}</span>
                  <ChevronDown
                    className={cn(
                      "w-3.5 h-3.5 text-base-400 transition-transform duration-150",
                      statusDropdownOpen && "rotate-180",
                    )}
                  />
                </button>
                {statusDropdownOpen && (
                  <div className="absolute top-full left-0 mt-1.5 min-w-[160px] bg-base-800 border border-base-700 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="p-1.5 max-h-64 overflow-y-auto">
                      {(Object.keys(STATUS_CONFIG) as TaskStatus[]).map((s) => {
                        const config = STATUS_CONFIG[s];
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => {
                              handleFieldChange(setStatus, s);
                              setStatusDropdownOpen(false);
                            }}
                            className={cn(
                              "w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-sm transition-colors",
                              status === s
                                ? "bg-accent-500/10 text-base-100"
                                : "text-base-300 hover:bg-base-700/50",
                            )}
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                                style={{ backgroundColor: config.color }}
                              />
                              {config.label}
                            </span>
                            {status === s && (
                              <Check className="w-4 h-4 text-accent-500" />
                            )}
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
                  onClick={() => setPriorityDropdownOpen(!priorityDropdownOpen)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 bg-base-800 border rounded-lg text-sm transition-all duration-150",
                    priorityDropdownOpen
                      ? "ring-2 ring-accent-500/20 border-accent-500"
                      : "border-base-700 hover:border-base-600",
                    priorityConfig.color,
                  )}
                >
                  {priorityConfig.icon && (
                    <priorityConfig.icon className="w-4 h-4" />
                  )}
                  <span>{priorityConfig.label}</span>
                  <ChevronDown
                    className={cn(
                      "w-3.5 h-3.5 text-base-400 transition-transform duration-150",
                      priorityDropdownOpen && "rotate-180",
                    )}
                  />
                </button>
                {priorityDropdownOpen && (
                  <div className="absolute top-full left-0 mt-1.5 min-w-[150px] bg-base-800 border border-base-700 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="p-1.5">
                      {(Object.keys(PRIORITY_CONFIG) as TaskPriority[]).map(
                        (p) => {
                          const config = PRIORITY_CONFIG[p];
                          return (
                            <button
                              key={p}
                              type="button"
                              onClick={() => {
                                handleFieldChange(setPriority, p);
                                setPriorityDropdownOpen(false);
                              }}
                              className={cn(
                                "w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-sm transition-colors",
                                priority === p
                                  ? "bg-accent-500/10"
                                  : "hover:bg-base-700/50",
                                config.color,
                              )}
                            >
                              <span className="flex items-center gap-2">
                                {config.icon && (
                                  <config.icon className="w-4 h-4" />
                                )}
                                {config.label}
                              </span>
                              {priority === p && (
                                <Check className="w-4 h-4 text-accent-500" />
                              )}
                            </button>
                          );
                        },
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Assignee dropdown */}
              <div className="relative" ref={assigneeRef}>
                <button
                  type="button"
                  onClick={() => setAssigneeDropdownOpen(!assigneeDropdownOpen)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 bg-base-800 border rounded-lg text-sm transition-all duration-150",
                    assigneeDropdownOpen
                      ? "ring-2 ring-accent-500/20 border-accent-500"
                      : "border-base-700 hover:border-base-600",
                  )}
                >
                  <Users className="w-4 h-4 text-base-400" />
                  {selectedAssignees.length > 0 ? (
                    <div className="flex items-center -space-x-1">
                      {selectedAssignees.slice(0, 3).map((agent) => (
                        <span
                          key={agent.id}
                          className="w-5 h-5 rounded-full bg-base-700 border border-base-800 flex items-center justify-center text-xs"
                          title={agent.name}
                        >
                          {agent.avatar_emoji}
                        </span>
                      ))}
                      {selectedAssignees.length > 3 && (
                        <span className="text-xs text-base-400 ml-1">
                          +{selectedAssignees.length - 3}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-base-400">Unassigned</span>
                  )}
                  <ChevronDown
                    className={cn(
                      "w-3.5 h-3.5 text-base-400 transition-transform duration-150",
                      assigneeDropdownOpen && "rotate-180",
                    )}
                  />
                </button>
                {assigneeDropdownOpen && (
                  <div className="absolute top-full left-0 mt-1.5 min-w-[200px] bg-base-800 border border-base-700 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="p-1.5 max-h-64 overflow-y-auto">
                      {agents?.map((agent) => {
                        const isSelected = assigneeIds.includes(agent.id);
                        return (
                          <button
                            key={agent.id}
                            type="button"
                            onClick={() => toggleAssignee(agent.id)}
                            className={cn(
                              "w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-sm transition-colors",
                              isSelected
                                ? "bg-accent-500/10 text-base-100"
                                : "text-base-300 hover:bg-base-700/50",
                            )}
                          >
                            <span className="flex items-center gap-2">
                              <span className="text-lg">
                                {agent.avatar_emoji}
                              </span>
                              <span>{agent.name}</span>
                            </span>
                            {isSelected && (
                              <Check className="w-4 h-4 text-accent-500" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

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
                      href={`/documents?search=${encodeURIComponent(doc.title)}`}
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
            <div className="border-t border-base-800 pt-6">
              <div className="flex items-center gap-3 mb-4">
                <MessageSquare className="w-5 h-5 text-accent-500" />
                <h3 className="text-lg font-semibold text-base-100">
                  Comments ({messages.length})
                </h3>
              </div>

              {/* Comments list */}
              <div className="space-y-3 mb-4">
                {loadingMessages ? (
                  <CommentsSkeleton />
                ) : messages.length === 0 ? (
                  <div className="text-center py-8 text-base-500">
                    <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p>No comments yet</p>
                    <p className="text-sm">Start the conversation!</p>
                  </div>
                ) : (
                  messages.map((message) => (
                    <CommentItem key={message.id} message={message} />
                  ))
                )}
              </div>

              {/* Comment input */}
              <form onSubmit={handleSubmitComment} className="flex gap-3">
                <div className="flex-1 relative">
                  <MentionInput
                    value={newComment}
                    onChange={setNewComment}
                    placeholder={
                      user
                        ? "Add a comment... (type @ to mention)"
                        : "Sign in to comment"
                    }
                    disabled={!user}
                    rows={2}
                    className="w-full px-4 py-3 bg-base-950 border border-base-800 rounded-lg text-sm resize-none focus:outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 disabled:opacity-50 placeholder:text-base-600"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                        handleSubmitComment(e);
                      }
                    }}
                  />
                </div>
                <button
                  type="submit"
                  disabled={!newComment.trim() || isSubmitting || !user}
                  className="px-4 py-2.5 bg-accent-500 text-base-950 rounded-lg font-medium hover:bg-accent-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors self-end min-h-[44px] flex items-center gap-2"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>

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

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="bg-base-900 border border-base-700 rounded-xl w-full max-w-md overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <h3 className="text-lg font-semibold text-base-100 mb-2">
                Delete Task
              </h3>
              <p className="text-sm text-base-400">
                Are you sure you want to delete &ldquo;{taskDetails.title}
                &rdquo;? This action cannot be undone.
              </p>
            </div>
            <div className="px-6 pb-6 flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isDeleting}
                className="flex-1 px-4 py-2.5 rounded-lg text-sm font-medium bg-base-800 text-base-300 hover:bg-base-700 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex-1 px-4 py-2.5 rounded-lg text-sm font-medium bg-rose-600 text-white hover:bg-rose-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  "Delete"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Sub-components
// ============================================================================

function CommentItem({ message }: { message: MessageWithAgent }) {
  const authorName = message.agent?.name || "User";
  const authorEmoji = message.agent?.avatar_emoji;
  const isAgent = !!message.agent;

  return (
    <div className="flex gap-3 p-3 bg-base-950 border border-base-800 rounded-lg">
      <div
        className={cn(
          "w-8 h-8 rounded-full flex items-center justify-center text-sm flex-shrink-0",
          isAgent ? "bg-accent-500/20" : "bg-base-800",
        )}
      >
        {authorEmoji || authorName.charAt(0).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-medium text-sm text-base-200">
            {authorName}
          </span>
          {isAgent && (
            <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-accent-500/20 text-accent-400">
              Agent
            </span>
          )}
          <span className="text-xs text-base-500">
            {formatRelativeTime(message.created_at)}
          </span>
        </div>
        <div className="text-sm text-base-300">
          <LazyMarkdownViewer content={message.content} />
        </div>
      </div>
    </div>
  );
}

function CommentsSkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2].map((i) => (
        <div
          key={i}
          className="flex gap-3 p-3 bg-base-950 rounded-lg animate-pulse"
        >
          <div className="w-8 h-8 rounded-full bg-base-800" />
          <div className="flex-1">
            <div className="h-4 bg-base-800 rounded w-1/4 mb-2" />
            <div className="h-4 bg-base-800 rounded w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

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
