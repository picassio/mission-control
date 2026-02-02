import { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import { useTaskWithDetails, useTaskMutations, useAgents } from "../hooks";
import { messagesApi, type MessageWithAgent } from "../lib/api";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "./Toast";
import { formatDateTime } from "../lib/utils";
import { MentionInput } from "./MentionInput";
import type { TaskStatus, TaskPriority } from "../lib/database.types";
import {
  Inbox,
  UserCheck,
  Zap,
  Eye,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  SignalHigh,
  SignalMedium,
  SignalLow,
  X,
  Send,
  Loader2,
  FileText,
  Tag,
  Users,
  MessageSquare,
  Clock,
  Calendar,
  GitBranch,
  Archive,
} from "lucide-react";

interface TaskDetailProps {
  taskId: string;
  onClose: () => void;
}

// Enhanced status configuration with Lucide icons
const STATUS_CONFIG: Record<
  TaskStatus,
  {
    label: string;
    color: string;
    bgColor: string;
    borderColor: string;
    icon: React.ReactNode;
  }
> = {
  inbox: {
    label: "Inbox",
    color: "#6b7280",
    bgColor: "rgba(107, 114, 128, 0.15)",
    borderColor: "rgba(107, 114, 128, 0.3)",
    icon: <Inbox className="w-4 h-4" />,
  },
  assigned: {
    label: "Assigned",
    color: "#f59e0b",
    bgColor: "rgba(245, 158, 11, 0.15)",
    borderColor: "rgba(245, 158, 11, 0.3)",
    icon: <UserCheck className="w-4 h-4" />,
  },
  in_progress: {
    label: "In Progress",
    color: "#3b82f6",
    bgColor: "rgba(59, 130, 246, 0.15)",
    borderColor: "rgba(59, 130, 246, 0.3)",
    icon: <Zap className="w-4 h-4" />,
  },
  review: {
    label: "Review",
    color: "#a855f7",
    bgColor: "rgba(168, 85, 247, 0.15)",
    borderColor: "rgba(168, 85, 247, 0.3)",
    icon: <Eye className="w-4 h-4" />,
  },
  done: {
    label: "Done",
    color: "#10b981",
    bgColor: "rgba(16, 185, 129, 0.15)",
    borderColor: "rgba(16, 185, 129, 0.3)",
    icon: <CheckCircle2 className="w-4 h-4" />,
  },
  blocked: {
    label: "Blocked",
    color: "#ef4444",
    bgColor: "rgba(239, 68, 68, 0.15)",
    borderColor: "rgba(239, 68, 68, 0.3)",
    icon: <AlertCircle className="w-4 h-4" />,
  },
  archived: {
    label: "Archived",
    color: "#64748b",
    bgColor: "rgba(100, 116, 139, 0.15)",
    borderColor: "rgba(100, 116, 139, 0.3)",
    icon: <Archive className="w-4 h-4" />,
  },
};

// Enhanced priority configuration with Lucide icons
const PRIORITY_CONFIG: Record<
  TaskPriority,
  {
    label: string;
    color: string;
    bgColor: string;
    borderColor: string;
    icon: React.ReactNode;
  }
> = {
  urgent: {
    label: "Urgent",
    color: "#ef4444",
    bgColor: "rgba(239, 68, 68, 0.15)",
    borderColor: "rgba(239, 68, 68, 0.3)",
    icon: <AlertTriangle className="w-4 h-4" />,
  },
  high: {
    label: "High",
    color: "#f59e0b",
    bgColor: "rgba(245, 158, 11, 0.15)",
    borderColor: "rgba(245, 158, 11, 0.3)",
    icon: <SignalHigh className="w-4 h-4" />,
  },
  medium: {
    label: "Medium",
    color: "#6366f1",
    bgColor: "rgba(99, 102, 241, 0.15)",
    borderColor: "rgba(99, 102, 241, 0.3)",
    icon: <SignalMedium className="w-4 h-4" />,
  },
  low: {
    label: "Low",
    color: "#6b7280",
    bgColor: "rgba(107, 114, 128, 0.15)",
    borderColor: "rgba(107, 114, 128, 0.3)",
    icon: <SignalLow className="w-4 h-4" />,
  },
};

export function TaskDetail({ taskId, onClose }: TaskDetailProps) {
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [messages, setMessages] = useState<MessageWithAgent[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  
  // Edit mode state
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPriority, setEditPriority] = useState<TaskPriority>("medium");
  const [editAssignees, setEditAssignees] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const { data: taskDetails, loading: taskLoading, refetch } =
    useTaskWithDetails(taskId);
  const { data: agents } = useAgents();
  const { updateAsync, deleteAsync } = useTaskMutations();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { user } = useAuth();
  const toast = useToast();
  
  // Initialize edit state when task loads
  useEffect(() => {
    if (taskDetails) {
      setEditTitle(taskDetails.title);
      setEditDescription(taskDetails.description || "");
      setEditPriority(taskDetails.priority);
      setEditAssignees(taskDetails.assignee_ids || []);
    }
  }, [taskDetails]);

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

  // Load messages
  useEffect(() => {
    if (taskId) {
      setLoadingMessages(true);
      messagesApi
        .listByTask(taskId)
        .then(setMessages)
        .finally(() => setLoadingMessages(false));

      const subscription = messagesApi.subscribeToTask(taskId, (newMessage) => {
        setMessages((prev) => [...prev, newMessage]);
      });

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [taskId]);

  const handleStatusChange = async (status: TaskStatus) => {
    try {
      await updateAsync({ id: taskId, updates: { status } });
      toast.success(
        "Status Updated",
        `Task moved to ${STATUS_CONFIG[status].label}`,
      );
    } catch (error) {
      console.error("Failed to update status:", error);
      toast.error("Failed to update status", "Please try again");
    }
  };
  
  const handleStartEdit = () => {
    if (taskDetails) {
      setEditTitle(taskDetails.title);
      setEditDescription(taskDetails.description || "");
      setEditPriority(taskDetails.priority);
      setEditAssignees(taskDetails.assignee_ids || []);
      setIsEditing(true);
    }
  };
  
  const handleCancelEdit = () => {
    setIsEditing(false);
    if (taskDetails) {
      setEditTitle(taskDetails.title);
      setEditDescription(taskDetails.description || "");
      setEditPriority(taskDetails.priority);
      setEditAssignees(taskDetails.assignee_ids || []);
    }
  };
  
  const handleSaveEdit = async () => {
    if (!editTitle.trim()) {
      toast.error("Title required", "Please enter a task title");
      return;
    }
    
    setIsSaving(true);
    try {
      await updateAsync({
        id: taskId,
        updates: {
          title: editTitle.trim(),
          description: editDescription.trim() || null,
          priority: editPriority,
          assignee_ids: editAssignees,
        },
      });
      toast.success("Task Updated", "Changes saved successfully");
      setIsEditing(false);
      refetch();
    } catch (error) {
      console.error("Failed to update task:", error);
      toast.error("Failed to save", "Please try again");
    } finally {
      setIsSaving(false);
    }
  };
  
  const toggleAssignee = (agentId: string) => {
    setEditAssignees((prev) =>
      prev.includes(agentId)
        ? prev.filter((id) => id !== agentId)
        : [...prev, agentId]
    );
  };
  
  const handleDelete = async () => {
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
  };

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

  if (taskLoading || !taskDetails) {
    return <TaskDetailSkeleton onClose={onClose} />;
  }

  const assignees =
    agents?.filter((a) => taskDetails.assignee_ids.includes(a.id)) || [];
  const statusConfig = STATUS_CONFIG[taskDetails.status] || STATUS_CONFIG.inbox;
  const priorityConfig =
    PRIORITY_CONFIG[taskDetails.priority] || PRIORITY_CONFIG.medium;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-detail-title"
    >
      <div
        className="modal-content w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col"
        style={{
          borderLeftWidth: "4px",
          borderLeftColor: priorityConfig.color,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-6 py-5 border-b border-[--color-border]"
          style={{
            background: `linear-gradient(135deg, ${priorityConfig.bgColor} 0%, var(--color-bg-card) 50%)`,
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-3">
                {/* Status Badge */}
                <span
                  className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider rounded-lg"
                  style={{
                    backgroundColor: statusConfig.bgColor,
                    color: statusConfig.color,
                    border: `1px solid ${statusConfig.borderColor}`,
                  }}
                >
                  {statusConfig.icon}
                  {statusConfig.label}
                </span>

                {/* Priority Badge */}
                <span
                  className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider rounded-lg"
                  style={{
                    backgroundColor: priorityConfig.bgColor,
                    color: priorityConfig.color,
                    border: `1px solid ${priorityConfig.borderColor}`,
                  }}
                >
                  {priorityConfig.icon}
                  {priorityConfig.label}
                </span>
              </div>

              {isEditing ? (
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="text-2xl font-bold text-[--color-text-primary] leading-tight bg-[--color-bg-card] border border-[--color-border] rounded-lg px-3 py-1 w-full focus:outline-none focus:border-[--color-accent-primary]"
                  placeholder="Task title"
                  autoFocus
                />
              ) : (
                <h2
                  id="task-detail-title"
                  className="text-2xl font-bold text-[--color-text-primary] leading-tight"
                >
                  {taskDetails.title}
                </h2>
              )}

              <div className="flex items-center gap-4 mt-3 text-xs text-[--color-text-muted]">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  Created{" "}
                  {formatDateTime(new Date(taskDetails.created_at).getTime())}
                </span>
                {taskDetails.updated_at !== taskDetails.created_at && (
                  <>
                    <span className="w-1 h-1 rounded-full bg-[--color-text-muted]" />
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Updated{" "}
                      {formatDateTime(
                        new Date(taskDetails.updated_at).getTime(),
                      )}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isEditing ? (
                <>
                  <button
                    onClick={handleCancelEdit}
                    disabled={isSaving}
                    className="px-3 py-1.5 text-sm rounded-lg border border-[--color-border] hover:bg-[--color-bg-hover] transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEdit}
                    disabled={isSaving}
                    className="px-3 py-1.5 text-sm rounded-lg bg-[--color-accent-primary] text-white hover:brightness-110 transition-all disabled:opacity-50 flex items-center gap-1"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save"
                    )}
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={handleStartEdit}
                    className="px-3 py-1.5 text-sm rounded-lg border border-[--color-border] hover:bg-[--color-bg-hover] transition-colors flex items-center gap-1"
                  >
                    ✏️ Edit
                  </button>
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    className="px-3 py-1.5 text-sm rounded-lg border border-red-300 text-red-600 hover:bg-red-50 transition-colors flex items-center gap-1"
                  >
                    🗑️ Delete
                  </button>
                </>
              )}
              <button
                onClick={onClose}
                className="p-2.5 hover:bg-[--color-bg-hover] rounded-xl transition-all hover:scale-105 text-[--color-text-muted] hover:text-[--color-text-primary]"
                aria-label="Close task details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6">
            {/* Description */}
            <section className="bg-[--color-bg-hover]/50 rounded-xl p-4 border border-[--color-border-subtle]">
              <SectionHeader
                icon={<FileText className="w-4 h-4" />}
                title="Description"
              />
              <div className="mt-3">
                {isEditing ? (
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    rows={6}
                    className="w-full px-3 py-2 bg-[--color-bg-card] border border-[--color-border] rounded-lg text-sm resize-none focus:outline-none focus:border-[--color-accent-primary]"
                    placeholder="Task description (Markdown supported)"
                  />
                ) : (
                  <div className="prose prose-sm prose-invert max-w-none">
                    {taskDetails.description ? (
                      <ReactMarkdown
                        components={{
                          p: ({ children }) => (
                            <p className="text-sm text-[--color-text-primary] leading-relaxed mb-3">
                              {children}
                            </p>
                          ),
                          code: ({ children }) => (
                            <code className="px-1.5 py-0.5 bg-[--color-bg-muted] rounded-md text-xs font-mono text-[--color-accent-primary]">
                              {children}
                            </code>
                          ),
                          pre: ({ children }) => (
                            <pre className="p-3 bg-[--color-bg-muted] rounded-lg overflow-x-auto text-xs mb-3 border border-[--color-border]">
                              {children}
                            </pre>
                          ),
                          ul: ({ children }) => (
                            <ul className="list-disc list-inside space-y-1 mb-3 text-sm">
                              {children}
                            </ul>
                          ),
                          ol: ({ children }) => (
                            <ol className="list-decimal list-inside space-y-1 mb-3 text-sm">
                              {children}
                            </ol>
                          ),
                          li: ({ children }) => (
                            <li className="text-[--color-text-primary]">
                              {children}
                            </li>
                          ),
                          h1: ({ children }) => (
                            <h1 className="text-lg font-bold mb-2 text-[--color-text-primary]">
                              {children}
                            </h1>
                          ),
                          h2: ({ children }) => (
                            <h2 className="text-base font-bold mb-2 text-[--color-text-primary]">
                              {children}
                            </h2>
                          ),
                          h3: ({ children }) => (
                            <h3 className="text-sm font-bold mb-2 text-[--color-text-primary]">
                              {children}
                            </h3>
                          ),
                          a: ({ href, children }) => (
                            <a
                              href={href}
                              className="text-[--color-accent-primary] hover:underline"
                            >
                              {children}
                            </a>
                          ),
                          blockquote: ({ children }) => (
                            <blockquote
                              className="border-l-2 pl-3 italic text-[--color-text-secondary] my-3"
                              style={{ borderLeftColor: priorityConfig.color }}
                            >
                              {children}
                            </blockquote>
                          ),
                          strong: ({ children }) => (
                            <strong className="font-semibold text-[--color-text-primary]">
                              {children}
                            </strong>
                          ),
                        }}
                      >
                        {taskDetails.description}
                      </ReactMarkdown>
                    ) : (
                      <p className="text-sm text-[--color-text-muted] italic flex items-center gap-2">
                        <FileText className="w-4 h-4" />
                        No description provided.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>
            
            {/* Priority (Edit Mode) */}
            {isEditing && (
              <section>
                <SectionHeader
                  icon={<AlertTriangle className="w-4 h-4" />}
                  title="Priority"
                />
                <div className="flex flex-wrap gap-2 mt-3">
                  {(Object.keys(PRIORITY_CONFIG) as TaskPriority[]).map((priority) => {
                    const config = PRIORITY_CONFIG[priority];
                    const isActive = editPriority === priority;
                    return (
                      <button
                        key={priority}
                        type="button"
                        onClick={() => setEditPriority(priority)}
                        className={`flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl transition-all ${
                          isActive ? "ring-2 ring-offset-1" : ""
                        }`}
                        style={{
                          backgroundColor: isActive ? config.bgColor : "var(--color-bg-muted)",
                          color: isActive ? config.color : "var(--color-text-muted)",
                          border: `1px solid ${isActive ? config.borderColor : "var(--color-border)"}`,
                        }}
                      >
                        {config.icon}
                        {config.label}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
            
            {/* Assignees (Edit Mode) */}
            {isEditing && (
              <section>
                <SectionHeader
                  icon={<Users className="w-4 h-4" />}
                  title="Assignees"
                />
                <div className="flex flex-wrap gap-2 mt-3">
                  {agents?.map((agent) => {
                    const isSelected = editAssignees.includes(agent.id);
                    return (
                      <button
                        key={agent.id}
                        type="button"
                        onClick={() => toggleAssignee(agent.id)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm transition-all ${
                          isSelected
                            ? "bg-[--color-accent-primary] text-white"
                            : "bg-[--color-bg-muted] text-[--color-text-secondary] hover:bg-[--color-bg-hover]"
                        }`}
                      >
                        <span>{agent.avatar_emoji}</span>
                        <span>{agent.name}</span>
                        {isSelected && <span>✓</span>}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Status Selector */}
            <section>
              <SectionHeader
                icon={<GitBranch className="w-4 h-4" />}
                title="Update Status"
              />
              <div className="flex flex-wrap gap-2 mt-3">
                {(Object.keys(STATUS_CONFIG) as TaskStatus[]).map((status) => {
                  const config = STATUS_CONFIG[status];
                  const isActive = taskDetails.status === status;
                  return (
                    <button
                      key={status}
                      onClick={() => handleStatusChange(status)}
                      className={`flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl transition-all hover:scale-105 ${
                        isActive
                          ? "ring-2 ring-offset-1 ring-offset-[--color-bg-card]"
                          : "hover:opacity-80"
                      }`}
                      style={{
                        backgroundColor: isActive
                          ? config.bgColor
                          : "var(--color-bg-muted)",
                        color: isActive
                          ? config.color
                          : "var(--color-text-muted)",
                        border: `1px solid ${isActive ? config.borderColor : "var(--color-border)"}`,
                        boxShadow: isActive
                          ? `0 4px 12px ${config.bgColor}`
                          : "none",
                        ["--tw-ring-color" as string]: isActive
                          ? config.color
                          : "transparent",
                      }}
                    >
                      {config.icon}
                      {config.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Assignees */}
            <section>
              <SectionHeader
                icon={<Users className="w-4 h-4" />}
                title="Assignees"
              />
              <div className="flex flex-wrap gap-3 mt-3">
                {assignees.length > 0 ? (
                  assignees.map((agent) => (
                    <div
                      key={agent.id}
                      className="flex items-center gap-3 px-4 py-3 bg-[--color-bg-hover] rounded-xl border border-[--color-border] hover:border-[--color-accent-primary]/30 transition-colors"
                    >
                      <span className="text-2xl">{agent.avatar_emoji}</span>
                      <div>
                        <div className="text-sm font-bold text-[--color-text-primary]">
                          {agent.name}
                        </div>
                        <div className="text-[11px] text-[--color-text-muted] uppercase tracking-wider">
                          {agent.role}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex items-center gap-2 px-4 py-3 bg-[--color-bg-muted]/50 rounded-xl border border-dashed border-[--color-border]">
                    <Users className="w-5 h-5 text-[--color-text-muted]" />
                    <span className="text-sm text-[--color-text-muted]">
                      No agents assigned
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Tags */}
            {taskDetails.tags.length > 0 && (
              <section>
                <SectionHeader
                  icon={<Tag className="w-4 h-4" />}
                  title="Tags"
                />
                <div className="flex flex-wrap gap-2 mt-3">
                  {taskDetails.tags.map((tag, index) => (
                    <span
                      key={tag}
                      className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded-lg flex items-center gap-1"
                      style={{
                        backgroundColor: `var(--color-tag-${["blue", "purple", "green", "orange"][index % 4]}-bg)`,
                        color: `var(--color-tag-${["blue", "purple", "green", "orange"][index % 4]}-text)`,
                      }}
                    >
                      <Tag className="w-3 h-3" />
                      {tag}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Comments */}
            <section>
              <SectionHeader
                icon={<MessageSquare className="w-4 h-4" />}
                title={`Comments (${messages.length})`}
              />
              <div className="mt-3 space-y-3">
                {loadingMessages ? (
                  <CommentsSkeleton />
                ) : messages.length === 0 ? (
                  <div className="text-center py-10 px-4 bg-[--color-bg-hover]/50 rounded-xl border border-dashed border-[--color-border]">
                    <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-[--color-bg-muted] flex items-center justify-center">
                      <MessageSquare className="w-6 h-6 text-[--color-text-muted]" />
                    </div>
                    <p className="text-sm font-medium text-[--color-text-secondary]">
                      No comments yet
                    </p>
                    <p className="text-xs text-[--color-text-muted] mt-1">
                      Start the conversation!
                    </p>
                  </div>
                ) : (
                  messages.map((message) => (
                    <CommentItem key={message.id} message={message} />
                  ))
                )}
              </div>
            </section>
          </div>
        </div>

        {/* Comment Input */}
        <div className="px-6 py-4 border-t border-[--color-border] bg-[--color-bg-hover]/50">
          <form onSubmit={handleSubmitComment} className="flex gap-3">
            <div className="flex-1 relative">
              <MentionInput
                value={newComment}
                onChange={setNewComment}
                placeholder={
                  user
                    ? "Add a comment... (Markdown supported, type @ to mention)"
                    : "Sign in to comment"
                }
                disabled={!user}
                rows={2}
                className="w-full px-4 py-3 bg-[--color-bg-card] border border-[--color-border] rounded-xl text-sm resize-none focus:outline-none focus:border-[--color-accent-primary] focus:ring-1 focus:ring-[--color-accent-primary] disabled:opacity-50 placeholder:text-[--color-text-muted]"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    handleSubmitComment(e);
                  }
                }}
              />
              <p className="absolute bottom-2 right-3 text-[10px] text-[--color-text-muted]">
                Ctrl+Enter to send • Type @ to mention
              </p>
            </div>
            <button
              type="submit"
              disabled={!newComment.trim() || isSubmitting || !user}
              className="px-5 py-2 bg-[--color-accent-primary] text-white rounded-xl text-sm font-bold hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-all self-start hover:scale-105 active:scale-95 flex items-center gap-2"
              style={{ boxShadow: "0 4px 14px rgba(99, 102, 241, 0.4)" }}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin h-4 w-4" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Send
                </>
              )}
            </button>
          </form>
        </div>
      </div>
      
      {/* Delete Confirmation Dialog */}
      {showDeleteConfirm && (
        <div 
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div 
            className="bg-[--color-bg-card] rounded-xl w-full max-w-md overflow-hidden border border-[--color-border] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 text-center">
              <div className="w-14 h-14 mx-auto rounded-full bg-red-500/20 flex items-center justify-center text-2xl mb-4">
                🗑️
              </div>
              <h3 className="text-lg font-semibold text-[--color-text-primary] mb-2">
                Delete Task?
              </h3>
              <p className="text-sm text-[--color-text-secondary]">
                Are you sure you want to delete &quot;{taskDetails.title}&quot;? This action cannot be undone.
              </p>
            </div>
            <div className="px-6 pb-6 flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isDeleting}
                className="flex-1 px-4 py-2.5 rounded-lg text-sm font-medium bg-[--color-bg-muted] text-[--color-text-secondary] hover:bg-[--color-border] transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex-1 px-4 py-2.5 rounded-lg text-sm font-medium bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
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

function SectionHeader({
  icon,
  title,
}: {
  icon: React.ReactNode;
  title: string;
}) {
  return (
    <h3 className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-[--color-text-muted] uppercase">
      <span className="text-[--color-text-secondary]">{icon}</span>
      {title}
    </h3>
  );
}

function CommentItem({ message }: { message: MessageWithAgent }) {
  const authorName = message.agent?.name || "User";
  const authorEmoji = message.agent?.avatar_emoji;
  const isAgent = !!message.agent;

  return (
    <div className="flex gap-3 p-4 bg-[--color-bg-hover]/50 rounded-xl border border-[--color-border] hover:border-[--color-accent-primary]/20 transition-colors">
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0 border-2 ${
          isAgent
            ? "bg-[--color-accent-primary]/10 border-[--color-accent-primary]/30"
            : "bg-[--color-bg-muted] border-[--color-border]"
        }`}
      >
        {authorEmoji || (
          <span className="text-lg font-bold text-[--color-text-secondary]">
            {authorName.charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-sm text-[--color-text-primary]">
            {authorName}
          </span>
          {isAgent && (
            <span
              className="px-2 py-0.5 text-[10px] font-bold rounded-md uppercase tracking-wider flex items-center gap-1"
              style={{
                backgroundColor: "var(--color-tag-purple-bg)",
                color: "var(--color-tag-purple-text)",
              }}
            >
              <Zap className="w-3 h-3" />
              Agent
            </span>
          )}
          <span className="text-[11px] text-[--color-text-muted]">
            {formatDateTime(new Date(message.created_at).getTime())}
          </span>
        </div>
        <div className="mt-2 prose prose-sm prose-invert max-w-none">
          <ReactMarkdown
            components={{
              p: ({ children }) => (
                <p className="text-sm text-[--color-text-primary] leading-relaxed mb-2 last:mb-0">
                  {children}
                </p>
              ),
              code: ({ children }) => (
                <code className="px-1.5 py-0.5 bg-[--color-bg-muted] rounded-md text-xs font-mono text-[--color-accent-primary]">
                  {children}
                </code>
              ),
              pre: ({ children }) => (
                <pre className="p-3 bg-[--color-bg-muted] rounded-lg text-xs overflow-x-auto my-2 border border-[--color-border]">
                  {children}
                </pre>
              ),
              ul: ({ children }) => (
                <ul className="list-disc list-inside space-y-0.5 text-sm">
                  {children}
                </ul>
              ),
              ol: ({ children }) => (
                <ol className="list-decimal list-inside space-y-0.5 text-sm">
                  {children}
                </ol>
              ),
              li: ({ children }) => (
                <li className="text-[--color-text-primary]">{children}</li>
              ),
              a: ({ href, children }) => (
                <a
                  href={href}
                  className="text-[--color-accent-primary] hover:underline"
                >
                  {children}
                </a>
              ),
              strong: ({ children }) => (
                <strong className="font-bold">{children}</strong>
              ),
              em: ({ children }) => (
                <em className="italic text-[--color-text-secondary]">
                  {children}
                </em>
              ),
            }}
          >
            {message.content}
          </ReactMarkdown>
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
          className="flex gap-3 p-4 bg-[--color-bg-hover]/50 rounded-xl animate-pulse"
        >
          <div className="w-10 h-10 rounded-xl bg-[--color-bg-muted]" />
          <div className="flex-1">
            <div className="h-4 bg-[--color-bg-muted] rounded w-1/4 mb-2" />
            <div className="h-4 bg-[--color-bg-muted] rounded w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

function TaskDetailSkeleton({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center modal-overlay p-4"
      onClick={onClose}
    >
      <div className="modal-content w-full max-w-3xl p-6">
        <div className="animate-pulse space-y-4">
          <div className="flex gap-2">
            <div className="h-6 bg-[--color-bg-muted] rounded-lg w-20" />
            <div className="h-6 bg-[--color-bg-muted] rounded-lg w-24" />
          </div>
          <div className="h-8 bg-[--color-bg-muted] rounded-lg w-3/4" />
          <div className="h-4 bg-[--color-bg-muted] rounded-lg w-1/3" />
          <div className="h-px bg-[--color-border] my-4" />
          <div className="h-32 bg-[--color-bg-muted] rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export default TaskDetail;
