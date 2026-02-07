/**
 * Task Comments Section — extracted from TaskDetail.tsx
 *
 * Displays comments/messages on a task and allows posting new ones.
 */
import { useState, FormEvent } from "react";
import { MessageSquare, Send, Loader2 } from "lucide-react";
import { MentionInput } from "./MentionInput";
import { LazyMarkdownViewer } from "./LazyMarkdownViewer";
import { formatRelativeTime } from "../lib/formatters";
import { messagesApi, type MessageWithAgent } from "../lib/api";
import { cn } from "../lib/utils";

interface TaskCommentsProps {
  taskId: string;
  messages: MessageWithAgent[];
  loading: boolean;
  user: { id: string } | null;
  onMessageSent: () => void;
}

export function TaskComments({
  taskId,
  messages,
  loading,
  user,
  onMessageSent,
}: TaskCommentsProps) {
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || isSubmitting || !user) return;

    setIsSubmitting(true);
    try {
      await messagesApi.send({
        task_id: taskId,
        content: newComment.trim(),
        from_user_id: user.id,
      });
      setNewComment("");
      onMessageSent();
    } catch (err) {
      console.error("Failed to post comment:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="border-t border-base-800 pt-6 min-w-0">
      <div className="flex items-center gap-3 mb-4">
        <MessageSquare className="w-5 h-5 text-accent-500" />
        <h3 className="text-lg font-semibold text-base-100">
          Comments ({messages.length})
        </h3>
      </div>

      {/* Comments list */}
      <div className="space-y-3 mb-4">
        {loading ? (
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
      <form onSubmit={handleSubmit} className="flex gap-3">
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
                handleSubmit(e);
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
  );
}

function CommentItem({ message }: { message: MessageWithAgent }) {
  const authorName = message.agent?.name || "User";
  const authorEmoji = message.agent?.avatar_emoji;
  const isAgent = !!message.agent;

  return (
    <div className="flex gap-3 p-3 bg-base-950 border border-base-800 rounded-lg overflow-hidden">
      <div
        className={cn(
          "w-8 h-8 rounded-full flex items-center justify-center text-sm flex-shrink-0",
          isAgent ? "bg-accent-500/20" : "bg-base-800",
        )}
      >
        {authorEmoji || authorName.charAt(0).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0 overflow-hidden">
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
        <div className="text-sm text-base-300 overflow-x-auto break-words [&_pre]:max-w-full [&_code]:break-all [&_a]:break-all">
          <LazyMarkdownViewer content={message.content} />
        </div>
      </div>
    </div>
  );
}

export function CommentsSkeleton() {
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
