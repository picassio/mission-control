/**
 * Swipeable Task Card for Mobile
 * Swipe left to open actions, swipe right to complete/move forward
 */

import { useState, useRef, useCallback, TouchEvent } from "react";
import { useToast } from "./Toast";
import { tasksApi } from "../lib/api";
import type { Task, Agent, TaskStatus } from "../lib/database.types";

interface SwipeableTaskCardProps {
  task: Task;
  agents: Agent[];
  onSelect: () => void;
  onStatusChange?: () => void;
}

const STATUS_ORDER: TaskStatus[] = [
  "inbox",
  "assigned",
  "in_progress",
  "review",
  "done",
];

export function SwipeableTaskCard({
  task,
  agents,
  onSelect,
  onStatusChange,
}: SwipeableTaskCardProps) {
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startX = useRef(0);
  const currentX = useRef(0);
  const toast = useToast();

  const assignee =
    task.assignee_ids && task.assignee_ids.length > 0
      ? agents.find((a) => a.id === task.assignee_ids[0])
      : null;

  const getNextStatus = (): TaskStatus | null => {
    const currentIndex = STATUS_ORDER.indexOf(task.status);
    if (currentIndex < STATUS_ORDER.length - 1) {
      return STATUS_ORDER[currentIndex + 1];
    }
    return null;
  };

  const getPrevStatus = (): TaskStatus | null => {
    const currentIndex = STATUS_ORDER.indexOf(task.status);
    if (currentIndex > 0) {
      return STATUS_ORDER[currentIndex - 1];
    }
    return null;
  };

  const handleTouchStart = useCallback((e: TouchEvent) => {
    startX.current = e.touches[0].clientX;
    currentX.current = e.touches[0].clientX;
    setIsDragging(true);
  }, []);

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (!isDragging) return;
      currentX.current = e.touches[0].clientX;
      const diff = currentX.current - startX.current;
      // Limit the swipe distance
      const limitedDiff = Math.max(-100, Math.min(100, diff));
      setOffsetX(limitedDiff);
    },
    [isDragging],
  );

  const handleTouchEnd = useCallback(async () => {
    setIsDragging(false);
    const diff = offsetX;

    // Swipe right threshold (move forward in status)
    if (diff > 60) {
      const nextStatus = getNextStatus();
      if (nextStatus) {
        try {
          await tasksApi.updateStatus(task.id, nextStatus);
          toast.success(
            "Task moved",
            `Moved to ${nextStatus.replace("_", " ")}`,
          );
          onStatusChange?.();
        } catch {
          toast.error("Failed to update task");
        }
      }
    }
    // Swipe left threshold (move backward in status)
    else if (diff < -60) {
      const prevStatus = getPrevStatus();
      if (prevStatus) {
        try {
          await tasksApi.updateStatus(task.id, prevStatus);
          toast.success(
            "Task moved",
            `Moved to ${prevStatus.replace("_", " ")}`,
          );
          onStatusChange?.();
        } catch {
          toast.error("Failed to update task");
        }
      }
    }

    // Animate back to center
    setOffsetX(0);
  }, [offsetX, task.id, toast, onStatusChange]);

  const handleClick = useCallback(() => {
    if (Math.abs(offsetX) < 10) {
      onSelect();
    }
  }, [offsetX, onSelect]);

  const nextStatus = getNextStatus();
  const prevStatus = getPrevStatus();

  return (
    <div className="relative overflow-hidden rounded-lg">
      {/* Background actions */}
      <div className="absolute inset-0 flex">
        {/* Left action (swipe right reveals) */}
        <div
          className={`flex-1 flex items-center justify-start pl-4 transition-colors ${
            offsetX > 30 ? "bg-green-500" : "bg-green-500/50"
          }`}
        >
          {nextStatus && (
            <div className="text-white text-sm font-medium flex items-center gap-2">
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
                  d="M13 7l5 5m0 0l-5 5m5-5H6"
                />
              </svg>
              <span className="hidden sm:inline">
                {nextStatus.replace("_", " ")}
              </span>
            </div>
          )}
        </div>
        {/* Right action (swipe left reveals) */}
        <div
          className={`flex-1 flex items-center justify-end pr-4 transition-colors ${
            offsetX < -30 ? "bg-orange-500" : "bg-orange-500/50"
          }`}
        >
          {prevStatus && (
            <div className="text-white text-sm font-medium flex items-center gap-2">
              <span className="hidden sm:inline">
                {prevStatus.replace("_", " ")}
              </span>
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
                  d="M11 17l-5-5m0 0l5-5m-5 5h12"
                />
              </svg>
            </div>
          )}
        </div>
      </div>

      {/* Card content */}
      <div
        className="relative bg-[--color-bg-card] border border-[--color-border] p-4 transition-transform touch-pan-y"
        style={{
          transform: `translateX(${offsetX}px)`,
          transition: isDragging ? "none" : "transform 0.2s ease-out",
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleClick}
      >
        {/* Title */}
        <h3 className="text-sm font-medium text-[--color-text-primary] mb-2 line-clamp-2">
          {task.title}
        </h3>

        {/* Meta */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* Priority badge */}
            <span
              className={`text-[10px] font-semibold uppercase ${
                task.priority === "urgent"
                  ? "text-red-400"
                  : task.priority === "high"
                    ? "text-orange-400"
                    : task.priority === "medium"
                      ? "text-cyan-400"
                      : "text-gray-400"
              }`}
            >
              {task.priority}
            </span>
          </div>

          {/* Assignee */}
          {assignee && (
            <div className="flex items-center gap-1.5">
              <span className="text-sm">{assignee.avatar_emoji}</span>
              <span className="text-xs text-[--color-text-muted]">
                {assignee.name}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Swipe hint for mobile */}
      <div className="absolute bottom-1 left-1/2 -translate-x-1/2 md:hidden">
        <div className="w-8 h-1 bg-[--color-border] rounded-full opacity-50" />
      </div>
    </div>
  );
}
