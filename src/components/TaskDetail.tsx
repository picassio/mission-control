import { useState, useEffect } from "react";
import { useTaskWithDetails, useTaskMutations, useAgents } from "../hooks";
import { messagesApi, type MessageWithAgent } from "../lib/api";
import { useAuth } from "../hooks/useAuth";
import { formatDateTime } from "../lib/utils";
import type { TaskStatus } from "../lib/database.types";

interface TaskDetailProps {
  taskId: string;
  onClose: () => void;
}

// Task statuses in order
const TASK_STATUSES: TaskStatus[] = ["inbox", "assigned", "in_progress", "review", "done", "blocked"];

export function TaskDetail({ taskId, onClose }: TaskDetailProps) {
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [messages, setMessages] = useState<MessageWithAgent[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);

  const { data: taskDetails, loading: taskLoading } = useTaskWithDetails(taskId);
  const { data: agents } = useAgents();
  const { updateAsync } = useTaskMutations();
  const { user } = useAuth();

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
      messagesApi.listByTask(taskId)
        .then(setMessages)
        .finally(() => setLoadingMessages(false));
      
      // Subscribe to new messages
      const subscription = messagesApi.subscribeToTask(taskId, (newMessage) => {
        setMessages(prev => [...prev, newMessage]);
      });

      return () => { subscription.unsubscribe(); };
    }
  }, [taskId]);

  const handleStatusChange = async (status: TaskStatus) => {
    try {
      await updateAsync({ id: taskId, updates: { status } });
    } catch (error) {
      console.error("Failed to update status:", error);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !user) return;

    setIsSubmitting(true);
    try {
      // Parse @mentions from content
      const mentionRegex = /@(\w+)/g;
      const mentionNames: string[] = [];
      let match;
      while ((match = mentionRegex.exec(newComment)) !== null) {
        mentionNames.push(match[1]);
      }
      
      const mentionedAgents = agents?.filter(a => 
        mentionNames.some((name: string) => a.name.toLowerCase() === name.toLowerCase())
      ) || [];
      
      await messagesApi.send({
        task_id: taskId,
        from_user_id: user.id,
        content: newComment.trim(),
        mentions: mentionedAgents.map(a => a.id),
      });
      setNewComment("");
    } catch (error) {
      console.error("Failed to post comment:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (taskLoading || !taskDetails) {
    return <TaskDetailSkeleton onClose={onClose} />;
  }

  // Get assignee details
  const assignees = agents?.filter(a => taskDetails.assignee_ids.includes(a.id)) || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-detail-title"
    >
      <div
        className="bg-[--color-bg-card] rounded-xl w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <TaskDetailHeader
          title={taskDetails.title}
          titleId="task-detail-title"
          createdAt={taskDetails.created_at}
          onClose={onClose}
        />

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <TaskDescription description={taskDetails.description} />
          
          <TaskStatusSelector
            currentStatus={taskDetails.status}
            statuses={TASK_STATUSES}
            onStatusChange={handleStatusChange}
          />
          
          <TaskAssignees assignees={assignees} />
          
          {taskDetails.tags.length > 0 && (
            <TaskTags tags={taskDetails.tags} />
          )}
          
          <TaskComments messages={messages} loading={loadingMessages} />
        </div>

        {/* Comment Input */}
        <CommentInput
          value={newComment}
          onChange={setNewComment}
          onSubmit={handleSubmitComment}
          isSubmitting={isSubmitting}
          disabled={!user}
        />
      </div>
    </div>
  );
}

function TaskDetailSkeleton({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="bg-[--color-bg-card] rounded-xl p-6 w-full max-w-2xl">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-[--color-bg-muted] rounded w-3/4" />
          <div className="h-4 bg-[--color-bg-muted] rounded w-1/2" />
          <div className="h-24 bg-[--color-bg-muted] rounded" />
        </div>
      </div>
    </div>
  );
}

interface TaskDetailHeaderProps {
  title: string;
  titleId?: string;
  createdAt: string;
  onClose: () => void;
}

function TaskDetailHeader({ title, titleId, createdAt, onClose }: TaskDetailHeaderProps) {
  return (
    <div className="px-6 py-4 border-b border-[--color-border] flex items-start justify-between">
      <div className="flex-1 pr-4">
        <h2 id={titleId} className="text-lg font-semibold text-[--color-text-primary]">
          {title}
        </h2>
        <p className="text-sm text-[--color-text-secondary] mt-1">
          Created {formatDateTime(new Date(createdAt).getTime())}
        </p>
      </div>
      <button
        onClick={onClose}
        className="p-2 hover:bg-[--color-bg-muted] rounded-lg transition-colors"
        aria-label="Close task details"
      >
        <CloseIcon />
      </button>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function TaskDescription({ description }: { description: string | null }) {
  return (
    <div>
      <h3 className="text-xs font-semibold tracking-wide text-[--color-text-muted] mb-2">
        DESCRIPTION
      </h3>
      <p className="text-sm text-[--color-text-primary] leading-relaxed">
        {description || "No description provided."}
      </p>
    </div>
  );
}

interface TaskStatusSelectorProps {
  currentStatus: TaskStatus;
  statuses: TaskStatus[];
  onStatusChange: (status: TaskStatus) => void;
}

function TaskStatusSelector({ currentStatus, statuses, onStatusChange }: TaskStatusSelectorProps) {
  return (
    <div>
      <h3 className="text-xs font-semibold tracking-wide text-[--color-text-muted] mb-2">
        STATUS
      </h3>
      <div className="flex flex-wrap gap-2">
        {statuses.map((status) => (
          <button
            key={status}
            onClick={() => onStatusChange(status)}
            className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
              currentStatus === status
                ? "bg-[--color-text-primary] text-[--color-bg-card]"
                : "bg-[--color-bg-muted] text-[--color-text-secondary] hover:bg-[--color-border]"
            }`}
          >
            {status.replace("_", " ").toUpperCase()}
          </button>
        ))}
      </div>
    </div>
  );
}

interface Assignee {
  id: string;
  name: string;
  avatar_emoji: string;
}

function TaskAssignees({ assignees }: { assignees: Assignee[] }) {
  return (
    <div>
      <h3 className="text-xs font-semibold tracking-wide text-[--color-text-muted] mb-2">
        ASSIGNEES
      </h3>
      <div className="flex flex-wrap gap-2">
        {assignees.length > 0 ? (
          assignees.map((agent) => (
            <div
              key={agent.id}
              className="flex items-center gap-2 px-3 py-1.5 bg-[--color-bg-muted] rounded-lg"
            >
              <div className="w-6 h-6 rounded flex items-center justify-center text-sm">
                {agent.avatar_emoji}
              </div>
              <span className="text-sm">{agent.name}</span>
            </div>
          ))
        ) : (
          <span className="text-sm text-[--color-text-muted]">Unassigned</span>
        )}
      </div>
    </div>
  );
}

function TaskTags({ tags }: { tags: string[] }) {
  return (
    <div>
      <h3 className="text-xs font-semibold tracking-wide text-[--color-text-muted] mb-2">
        TAGS
      </h3>
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <span
            key={tag}
            className="px-2 py-1 bg-[--color-tag-blue-bg] text-[--color-tag-blue-text] text-xs font-semibold rounded"
          >
            {tag.toUpperCase()}
          </span>
        ))}
      </div>
    </div>
  );
}

function TaskComments({ messages, loading }: { messages: MessageWithAgent[]; loading: boolean }) {
  return (
    <div>
      <h3 className="text-xs font-semibold tracking-wide text-[--color-text-muted] mb-3">
        COMMENTS ({messages.length})
      </h3>

      <div className="space-y-4">
        {loading ? (
          <div className="animate-pulse space-y-4">
            {[1, 2].map(i => (
              <div key={i} className="flex gap-3">
                <div className="w-8 h-8 rounded bg-[--color-bg-muted]" />
                <div className="flex-1">
                  <div className="h-4 bg-[--color-bg-muted] rounded w-1/4 mb-2" />
                  <div className="h-4 bg-[--color-bg-muted] rounded w-3/4" />
                </div>
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <p className="text-sm text-[--color-text-muted] text-center py-4">
            No comments yet. Start the conversation!
          </p>
        ) : (
          messages.map((message) => (
            <CommentItem key={message.id} message={message} />
          ))
        )}
      </div>
    </div>
  );
}

function CommentItem({ message }: { message: MessageWithAgent }) {
  const authorName = message.agent?.name || "User";
  const authorEmoji = message.agent?.avatar_emoji;
  
  return (
    <div className="flex gap-3">
      <div className="w-8 h-8 rounded bg-[--color-text-primary] flex items-center justify-center text-[--color-bg-card] text-sm font-semibold flex-shrink-0">
        {authorEmoji || authorName.charAt(0)}
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sm">{authorName}</span>
          <span className="text-xs text-[--color-text-muted]">
            {formatDateTime(new Date(message.created_at).getTime())}
          </span>
        </div>
        <p className="text-sm text-[--color-text-primary] mt-1 leading-relaxed">
          {message.content}
        </p>
      </div>
    </div>
  );
}

interface CommentInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  isSubmitting: boolean;
  disabled?: boolean;
}

function CommentInput({ value, onChange, onSubmit, isSubmitting, disabled }: CommentInputProps) {
  return (
    <form onSubmit={onSubmit} className="px-6 py-4 border-t border-[--color-border]">
      <div className="flex gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={disabled ? "Sign in to comment" : "Add a comment... (use @name to mention)"}
          disabled={disabled}
          className="flex-1 px-4 py-2 border border-[--color-border] rounded-lg text-sm focus:outline-none focus:border-[--color-text-primary] disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!value.trim() || isSubmitting || disabled}
          className="px-4 py-2 bg-[--color-text-primary] text-[--color-bg-card] rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-colors"
        >
          Send
        </button>
      </div>
    </form>
  );
}
