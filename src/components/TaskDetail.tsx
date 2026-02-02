import { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import { useTaskWithDetails, useTaskMutations, useAgents } from "../hooks";
import { messagesApi, type MessageWithAgent } from "../lib/api";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "./Toast";
import { formatDateTime } from "../lib/utils";
import type { TaskStatus } from "../lib/database.types";

interface TaskDetailProps {
  taskId: string;
  onClose: () => void;
}

// Task statuses with display info
const STATUS_CONFIG: Record<
  TaskStatus,
  { label: string; color: string; bgColor: string }
> = {
  inbox: { label: "INBOX", color: "text-gray-400", bgColor: "bg-gray-500/20" },
  assigned: {
    label: "ASSIGNED",
    color: "text-yellow-400",
    bgColor: "bg-yellow-500/20",
  },
  in_progress: {
    label: "IN PROGRESS",
    color: "text-cyan-400",
    bgColor: "bg-cyan-500/20",
  },
  review: {
    label: "REVIEW",
    color: "text-purple-400",
    bgColor: "bg-purple-500/20",
  },
  done: { label: "DONE", color: "text-green-400", bgColor: "bg-green-500/20" },
  blocked: {
    label: "BLOCKED",
    color: "text-red-400",
    bgColor: "bg-red-500/20",
  },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  urgent: { label: "URGENT", color: "text-red-400" },
  high: { label: "HIGH", color: "text-orange-400" },
  medium: { label: "MEDIUM", color: "text-cyan-400" },
  low: { label: "LOW", color: "text-gray-400" },
};

export function TaskDetail({ taskId, onClose }: TaskDetailProps) {
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [messages, setMessages] = useState<MessageWithAgent[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);

  const { data: taskDetails, loading: taskLoading } =
    useTaskWithDetails(taskId);
  const { data: agents } = useAgents();
  const { updateAsync } = useTaskMutations();
  const { user } = useAuth();
  const toast = useToast();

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
        "Status updated",
        `Task moved to ${STATUS_CONFIG[status].label}`,
      );
    } catch (error) {
      console.error("Failed to update status:", error);
      toast.error("Failed to update status", "Please try again");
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-detail-title"
    >
      <div
        className="bg-[--color-bg-card] rounded-xl w-full max-w-3xl max-h-[85vh] overflow-hidden flex flex-col border border-[--color-border] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[--color-border] bg-[--color-bg-muted]/30">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-2">
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold rounded ${statusConfig.bgColor} ${statusConfig.color}`}
                >
                  {statusConfig.label}
                </span>
                <span
                  className={`text-[10px] font-semibold ${priorityConfig.color}`}
                >
                  {priorityConfig.label} PRIORITY
                </span>
              </div>
              <h2
                id="task-detail-title"
                className="text-xl font-semibold text-[--color-text-primary] leading-tight"
              >
                {taskDetails.title}
              </h2>
              <p className="text-xs text-[--color-text-muted] mt-2">
                Created{" "}
                {formatDateTime(new Date(taskDetails.created_at).getTime())}
                {taskDetails.updated_at !== taskDetails.created_at && (
                  <>
                    {" "}
                    · Updated{" "}
                    {formatDateTime(new Date(taskDetails.updated_at).getTime())}
                  </>
                )}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-[--color-bg-muted] rounded-lg transition-colors text-[--color-text-muted] hover:text-[--color-text-primary]"
              aria-label="Close task details"
            >
              <svg
                className="w-5 h-5"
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

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6">
            {/* Description */}
            <section>
              <SectionHeader icon="📝" title="Description" />
              <div className="mt-2 prose prose-sm prose-invert max-w-none">
                {taskDetails.description ? (
                  <ReactMarkdown
                    components={{
                      p: ({ children }) => (
                        <p className="text-sm text-[--color-text-primary] leading-relaxed mb-3">
                          {children}
                        </p>
                      ),
                      code: ({ children }) => (
                        <code className="px-1.5 py-0.5 bg-[--color-bg-muted] rounded text-xs font-mono text-cyan-400">
                          {children}
                        </code>
                      ),
                      pre: ({ children }) => (
                        <pre className="p-3 bg-[--color-bg-muted] rounded-lg overflow-x-auto text-xs mb-3">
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
                        <h1 className="text-lg font-bold mb-2">{children}</h1>
                      ),
                      h2: ({ children }) => (
                        <h2 className="text-base font-bold mb-2">{children}</h2>
                      ),
                      h3: ({ children }) => (
                        <h3 className="text-sm font-bold mb-2">{children}</h3>
                      ),
                      a: ({ href, children }) => (
                        <a
                          href={href}
                          className="text-cyan-400 hover:underline"
                        >
                          {children}
                        </a>
                      ),
                      blockquote: ({ children }) => (
                        <blockquote className="border-l-2 border-cyan-500 pl-3 italic text-[--color-text-secondary]">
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
                  <p className="text-sm text-[--color-text-muted] italic">
                    No description provided.
                  </p>
                )}
              </div>
            </section>

            {/* Status Selector */}
            <section>
              <SectionHeader icon="📊" title="Status" />
              <div className="flex flex-wrap gap-2 mt-2">
                {(Object.keys(STATUS_CONFIG) as TaskStatus[]).map((status) => {
                  const config = STATUS_CONFIG[status];
                  const isActive = taskDetails.status === status;
                  return (
                    <button
                      key={status}
                      onClick={() => handleStatusChange(status)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                        isActive
                          ? `${config.bgColor} ${config.color} ring-1 ring-current`
                          : "bg-[--color-bg-muted] text-[--color-text-muted] hover:text-[--color-text-secondary]"
                      }`}
                    >
                      {config.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Assignees */}
            <section>
              <SectionHeader icon="👥" title="Assignees" />
              <div className="flex flex-wrap gap-2 mt-2">
                {assignees.length > 0 ? (
                  assignees.map((agent) => (
                    <div
                      key={agent.id}
                      className="flex items-center gap-2 px-3 py-2 bg-[--color-bg-muted] rounded-lg border border-[--color-border]"
                    >
                      <span className="text-lg">{agent.avatar_emoji}</span>
                      <div>
                        <div className="text-sm font-medium">{agent.name}</div>
                        <div className="text-[10px] text-[--color-text-muted]">
                          {agent.role}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <span className="text-sm text-[--color-text-muted] italic">
                    No agents assigned
                  </span>
                )}
              </div>
            </section>

            {/* Tags */}
            {taskDetails.tags.length > 0 && (
              <section>
                <SectionHeader icon="🏷️" title="Tags" />
                <div className="flex flex-wrap gap-2 mt-2">
                  {taskDetails.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-1 bg-[--color-accent-primary]/20 text-[--color-accent-primary] text-xs font-semibold rounded"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Comments */}
            <section>
              <SectionHeader
                icon="💬"
                title={`Comments (${messages.length})`}
              />
              <div className="mt-3 space-y-4">
                {loadingMessages ? (
                  <CommentsSkeleton />
                ) : messages.length === 0 ? (
                  <div className="text-center py-8 bg-[--color-bg-muted]/30 rounded-lg border border-dashed border-[--color-border]">
                    <p className="text-sm text-[--color-text-muted]">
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
        <div className="px-6 py-4 border-t border-[--color-border] bg-[--color-bg-muted]/30">
          <form onSubmit={handleSubmitComment} className="flex gap-3">
            <textarea
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder={
                user
                  ? "Add a comment... (Markdown supported, @name to mention)"
                  : "Sign in to comment"
              }
              disabled={!user}
              rows={2}
              className="flex-1 px-4 py-2.5 bg-[--color-bg-card] border border-[--color-border] rounded-lg text-sm resize-none focus:outline-none focus:border-[--color-accent-primary] focus:ring-1 focus:ring-[--color-accent-primary] disabled:opacity-50 placeholder:text-[--color-text-muted]"
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  handleSubmitComment(e);
                }
              }}
            />
            <button
              type="submit"
              disabled={!newComment.trim() || isSubmitting || !user}
              className="px-4 py-2 bg-[--color-accent-primary] text-[--color-bg-main] rounded-lg text-sm font-semibold hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-all self-end"
            >
              {isSubmitting ? "..." : "Send"}
            </button>
          </form>
          <p className="text-[10px] text-[--color-text-muted] mt-2">
            Press Ctrl+Enter to send · Markdown supported
          </p>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ icon, title }: { icon: string; title: string }) {
  return (
    <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[--color-text-muted] uppercase">
      <span>{icon}</span>
      {title}
    </h3>
  );
}

function CommentItem({ message }: { message: MessageWithAgent }) {
  const authorName = message.agent?.name || "User";
  const authorEmoji = message.agent?.avatar_emoji;
  const isAgent = !!message.agent;

  return (
    <div className="flex gap-3 p-3 bg-[--color-bg-muted]/30 rounded-lg border border-[--color-border]/50">
      <div
        className={`w-9 h-9 rounded-lg flex items-center justify-center text-lg flex-shrink-0 ${
          isAgent ? "bg-[--color-accent-primary]/20" : "bg-[--color-bg-muted]"
        }`}
      >
        {authorEmoji || authorName.charAt(0).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-sm text-[--color-text-primary]">
            {authorName}
          </span>
          {isAgent && (
            <span className="px-1.5 py-0.5 bg-[--color-accent-primary]/20 text-[--color-accent-primary] text-[10px] font-bold rounded">
              AGENT
            </span>
          )}
          <span className="text-[10px] text-[--color-text-muted]">
            {formatDateTime(new Date(message.created_at).getTime())}
          </span>
        </div>
        <div className="mt-1.5 prose prose-sm prose-invert max-w-none">
          <ReactMarkdown
            components={{
              p: ({ children }) => (
                <p className="text-sm text-[--color-text-primary] leading-relaxed mb-2 last:mb-0">
                  {children}
                </p>
              ),
              code: ({ children }) => (
                <code className="px-1 py-0.5 bg-[--color-bg-muted] rounded text-xs font-mono text-cyan-400">
                  {children}
                </code>
              ),
              pre: ({ children }) => (
                <pre className="p-2 bg-[--color-bg-muted] rounded text-xs overflow-x-auto my-2">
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
                <a href={href} className="text-cyan-400 hover:underline">
                  {children}
                </a>
              ),
              strong: ({ children }) => (
                <strong className="font-semibold">{children}</strong>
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
          className="flex gap-3 p-3 bg-[--color-bg-muted]/30 rounded-lg animate-pulse"
        >
          <div className="w-9 h-9 rounded-lg bg-[--color-bg-muted]" />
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div className="bg-[--color-bg-card] rounded-xl p-6 w-full max-w-3xl border border-[--color-border]">
        <div className="animate-pulse space-y-4">
          <div className="flex gap-2">
            <div className="h-5 bg-[--color-bg-muted] rounded w-20" />
            <div className="h-5 bg-[--color-bg-muted] rounded w-24" />
          </div>
          <div className="h-7 bg-[--color-bg-muted] rounded w-3/4" />
          <div className="h-4 bg-[--color-bg-muted] rounded w-1/3" />
          <div className="h-px bg-[--color-border] my-4" />
          <div className="h-24 bg-[--color-bg-muted] rounded" />
        </div>
      </div>
    </div>
  );
}
