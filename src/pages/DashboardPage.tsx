/**
 * Main dashboard page — Premium Command Center
 */

import { useState, useEffect, useCallback, memo } from "react";
import { useAgents, useTasks } from "../hooks";
import { useNavigate } from "react-router-dom";

import { AgentsSidebar } from "../components/AgentsSidebar";
import { AgentDetailModal } from "../components/AgentDetailModal";
import { MissionQueue } from "../components/MissionQueue";
import { LiveFeed } from "../components/LiveFeed";
import { TaskDetail } from "../components/TaskDetail";
import { UserMenu } from "../components/UserMenu";
import { CreateTaskModal } from "../components/CreateTaskModal";
import { MobileNav, FloatingActionButton } from "../components/MobileNav";
import { ThemeToggle } from "../components/ThemeToggle";
import type { Agent } from "../lib/database.types";
import { formatClockTime, formatClockDate } from "../lib/utils";
import { useIsAdmin } from "../stores/authStore";

const CLOCK_UPDATE_INTERVAL = 1000;
const HEARTBEAT_TIMEOUT_MS = 20 * 60 * 1000; // 20 minutes

// Debug render counting
let renderCount = 0;
const DEBUG_RENDERS = import.meta.env.DEV;

export function DashboardPage() {
  if (DEBUG_RENDERS) {
    renderCount++;
    console.log(`[Dashboard] Render #${renderCount}`);
  }
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  // Clock state removed - moved to isolated Clock component to prevent full dashboard re-renders
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const { data: agents } = useAgents();
  const { data: tasks } = useTasks();

  // Responsive sidebar collapse
  useEffect(() => {
    const handleResize = () => {
      setSidebarCollapsed(window.innerWidth < 768);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Don't trigger if typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      // Ctrl/Cmd + N: New task
      if ((e.ctrlKey || e.metaKey) && e.key === "n") {
        e.preventDefault();
        setShowCreateTask(true);
        return;
      }

      // Escape: Close modals
      if (e.key === "Escape") {
        if (selectedTaskId) setSelectedTaskId(null);
        else if (selectedAgent) setSelectedAgent(null);
        else if (showCreateTask) setShowCreateTask(false);
        return;
      }

      // ? : Show keyboard shortcuts help
      if (e.key === "?" && !e.ctrlKey && !e.metaKey) {
        setShowShortcuts(true);
        return;
      }
    },
    [selectedTaskId, selectedAgent, showCreateTask],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const activeAgentsCount =
    agents?.filter((a) => {
      if (a.status === "active") return true;
      if (
        a.last_heartbeat &&
        Date.now() - new Date(a.last_heartbeat).getTime() < HEARTBEAT_TIMEOUT_MS
      )
        return true;
      return false;
    }).length || 0;

  const tasksInQueue = tasks?.filter((t) => t.status !== "done").length || 0;

  return (
    <div className="min-h-screen bg-[--color-bg-main] flex">
      {/* Skip to main content link for accessibility */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Left Sidebar - Agents (collapsible on mobile) */}
      <aside
        className={`${sidebarCollapsed ? "hidden" : "block"} md:block transition-all duration-300`}
        aria-label="Agents sidebar"
      >
        <AgentsSidebar agents={agents || []} onAgentSelect={setSelectedAgent} />
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header
          className="main-header h-16 flex items-center justify-between px-4 md:px-6 relative z-10"
          role="banner"
        >
          <div className="flex items-center gap-4 md:gap-6">
            {/* Mobile menu toggle */}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="md:hidden p-2.5 hover:bg-[--color-bg-hover] rounded-lg transition-all hover:scale-105"
              aria-label={
                sidebarCollapsed
                  ? "Open agents sidebar"
                  : "Close agents sidebar"
              }
              aria-expanded={!sidebarCollapsed}
              aria-controls="agents-sidebar"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M3 12h18M3 6h18M3 18h18" />
              </svg>
            </button>

            {/* Logo - Premium Design */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[--color-accent-primary] flex items-center justify-center shadow-lg shadow-[--color-accent-primary]/30">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  className="text-white"
                >
                  <circle cx="12" cy="12" r="10" />
                  <circle cx="12" cy="12" r="3" />
                  <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
                </svg>
              </div>
              <h1 className="logo-text hidden sm:block">Mission Control</h1>
            </div>

            {/* Stats - Enhanced Design */}
            <div
              className="hidden md:flex items-center gap-6 ml-4 pl-6 border-l border-[--color-border]"
              role="status"
              aria-live="polite"
            >
              <StatDisplay
                value={activeAgentsCount}
                label="Active Agents"
                color="success"
              />
              <StatDisplay
                value={tasksInQueue}
                label="Tasks Pending"
                color="warning"
              />
            </div>

            {/* Create Task Button - Premium Style */}
            <button
              onClick={() => setShowCreateTask(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[--color-accent-primary] hover:bg-[--color-accent-primary-hover] text-white font-semibold text-sm rounded-xl transition-all hover:scale-[1.02] hover:shadow-lg hover:shadow-[--color-accent-primary]/30 ml-2"
              aria-label="Create new task (Ctrl+N)"
              title="Create new task (Ctrl+N)"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span className="hidden sm:inline">New Task</span>
            </button>
          </div>

          <div className="flex items-center gap-2 md:gap-3">
            {/* Admin link - Premium */}
            {isAdmin && (
              <button
                onClick={() => navigate("/admin")}
                className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-lg text-[--color-text-secondary] hover:text-[--color-text-primary] hover:bg-[--color-bg-hover] transition-all"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                </svg>
                Admin
              </button>
            )}

            <div className="hidden md:block">
              <Clock />
            </div>
            <OnlineIndicator />
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>

        {/* Mobile Stats Bar */}
        <div className="md:hidden flex items-center justify-around py-3 bg-[--color-bg-card] border-b border-[--color-border]">
          <StatDisplay
            value={activeAgentsCount}
            label="Active"
            color="success"
          />
          <StatDisplay value={tasksInQueue} label="Pending" color="warning" />
        </div>

        {/* Content Area */}
        <main
          id="main-content"
          className="flex-1 flex flex-col md:flex-row overflow-hidden"
          role="main"
          aria-label="Mission queue and activity feed"
        >
          <MissionQueue onTaskSelect={setSelectedTaskId} />
          <div className="hidden lg:block">
            <LiveFeed />
          </div>
        </main>
      </div>

      {/* Task Detail Modal */}
      {selectedTaskId && (
        <TaskDetail
          taskId={selectedTaskId}
          onClose={() => setSelectedTaskId(null)}
        />
      )}

      {/* Create Task Modal */}
      <CreateTaskModal
        isOpen={showCreateTask}
        onClose={() => setShowCreateTask(false)}
      />

      {/* Agent Detail Modal */}
      {selectedAgent && (
        <AgentDetailModal
          agent={selectedAgent}
          onClose={() => setSelectedAgent(null)}
        />
      )}

      {/* Mobile Navigation */}
      <MobileNav />

      {/* Mobile Floating Action Button */}
      <FloatingActionButton
        onClick={() => setShowCreateTask(true)}
        label="Create new task"
      />

      {/* Keyboard Shortcuts Help Modal */}
      <KeyboardShortcutsModal
        isOpen={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />
    </div>
  );
}

interface StatDisplayProps {
  value: number;
  label: string;
  color?: "default" | "success" | "warning" | "danger" | "info";
}

function StatDisplay({ value, label, color = "default" }: StatDisplayProps) {
  const colorClasses = {
    default: "text-[--color-text-primary]",
    success: "text-[--color-accent-success]",
    warning: "text-[--color-accent-warning]",
    danger: "text-[--color-accent-danger]",
    info: "text-[--color-accent-primary]",
  };

  return (
    <div className="flex items-center gap-2.5">
      <span className={`text-xl font-bold ${colorClasses[color]}`}>
        {value}
      </span>
      <span className="text-xs font-medium text-[--color-text-muted] uppercase tracking-wider">
        {label}
      </span>
    </div>
  );
}

/**
 * Clock component with its own state to prevent parent re-renders.
 * Memoized to prevent unnecessary re-renders from parent.
 */
const Clock = memo(function Clock() {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), CLOCK_UPDATE_INTERVAL);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="text-right px-3 py-1.5 bg-[--color-bg-muted] rounded-xl">
      <div className="text-lg font-bold text-[--color-text-primary] font-mono tracking-tight">
        {formatClockTime(time)}
      </div>
      <div className="text-[10px] font-medium text-[--color-text-muted] uppercase tracking-wider">
        {formatClockDate(time)}
      </div>
    </div>
  );
});

function OnlineIndicator() {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-[--color-tag-green-bg] rounded-xl border border-[--color-tag-green-bg]">
      <div className="w-2 h-2 rounded-full bg-[--color-accent-success] animate-pulse" />
      <span className="text-xs font-bold text-[--color-accent-success] uppercase tracking-wider hidden sm:inline">
        Online
      </span>
    </div>
  );
}

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function KeyboardShortcutsModal({
  isOpen,
  onClose,
}: KeyboardShortcutsModalProps) {
  if (!isOpen) return null;

  const shortcuts = [
    { keys: ["Ctrl", "N"], description: "Create new task" },
    { keys: ["Esc"], description: "Close modal / deselect" },
    { keys: ["?"], description: "Show this help" },
  ];

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
    >
      <div
        className="modal-content max-w-md w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="shortcuts-title" className="modal-title">
            Keyboard Shortcuts
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[--color-text-muted] hover:text-[--color-text-primary] hover:bg-[--color-bg-hover] transition-all"
            aria-label="Close shortcuts help"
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
        <div className="p-6 space-y-4">
          {shortcuts.map((shortcut, index) => (
            <div key={index} className="flex items-center justify-between py-2">
              <span className="text-[--color-text-secondary] text-sm">
                {shortcut.description}
              </span>
              <div className="flex items-center gap-1.5">
                {shortcut.keys.map((key, i) => (
                  <span key={i} className="flex items-center">
                    <kbd className="px-2.5 py-1.5 text-xs font-mono font-bold bg-[--color-bg-muted] border border-[--color-border] rounded-lg text-[--color-text-primary] shadow-sm">
                      {key}
                    </kbd>
                    {i < shortcut.keys.length - 1 && (
                      <span className="mx-1.5 text-[--color-text-muted]">
                        +
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="p-4 border-t border-[--color-border] text-center bg-[--color-bg-hover]">
          <span className="text-sm text-[--color-text-muted]">
            Press{" "}
            <kbd className="px-2 py-1 text-xs font-mono font-bold bg-[--color-bg-muted] border border-[--color-border] rounded">
              Esc
            </kbd>{" "}
            to close
          </span>
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;
