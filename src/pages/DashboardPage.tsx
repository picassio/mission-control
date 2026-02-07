/**
 * Main dashboard page — Premium Command Center
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAgents, useKanban, useKeyboardShortcuts, type KeyboardShortcut } from "../hooks";

import { AgentsSidebar } from "../components/AgentsSidebar";
import { AgentDetailModal } from "../components/AgentDetailModal";
import { MissionQueue } from "../components/MissionQueue";
import { LiveFeed } from "../components/LiveFeed";
import { TaskDetail } from "../components/TaskDetail";
import { CreateTaskModal } from "../components/CreateTaskModal";
import { MobileNav, FloatingActionButton } from "../components/MobileNav";
import { KeyboardShortcutsModal } from "../components/KeyboardShortcutsModal";
import { SkipLink } from "../components/ScreenReaderAnnouncer";
import { TopBar } from "../components/TopBar";
import { initRealtimeSubscriptions, cleanupRealtimeSubscriptions } from "../lib/realtimeManager";
import type { Agent } from "../lib/database.types";

const HEARTBEAT_TIMEOUT_MS = 20 * 60 * 1000; // 20 minutes
const MOBILE_BREAKPOINT = 768;

export function DashboardPage() {
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const { data: agents } = useAgents();
  const { data: kanban } = useKanban();

  // Initialize realtime subscriptions once
  // This sets up debounced Supabase subscriptions that invalidate TanStack Query cache
  useEffect(() => {
    initRealtimeSubscriptions();
    return () => cleanupRealtimeSubscriptions();
  }, []);

  // Responsive sidebar collapse
  useEffect(() => {
    const handleResize = () => {
      setSidebarCollapsed(window.innerWidth < MOBILE_BREAKPOINT);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Keyboard shortcuts using the new hook
  const shortcuts = useMemo<KeyboardShortcut[]>(() => [
    {
      key: 'n',
      description: 'Create new task',
      category: 'Tasks',
      handler: () => setShowCreateTask(true),
    },
    {
      key: 'shift+?',
      description: 'Show keyboard shortcuts',
      category: 'Help',
      handler: () => setShowShortcuts(true),
    },
    {
      key: 'escape',
      description: 'Close modal / Clear selection',
      category: 'General',
      allowInInput: true,
      handler: () => {
        if (selectedTaskId) setSelectedTaskId(null);
        else if (selectedAgent) setSelectedAgent(null);
        else if (showCreateTask) setShowCreateTask(false);
        else if (showShortcuts) setShowShortcuts(false);
      },
    },
  ], [selectedTaskId, selectedAgent, showCreateTask, showShortcuts]);

  useKeyboardShortcuts({ shortcuts });

  // Legacy keyboard handler for additional shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Don't trigger if typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      // ? : Show keyboard shortcuts help
      if (e.key === "?" && !e.ctrlKey && !e.metaKey) {
        setShowShortcuts(true);
        return;
      }
    },
    [],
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

  const tasksInQueue = kanban
    ? Object.entries(kanban)
        .filter(([status]) => status !== "done" && status !== "archived")
        .reduce((sum, [, tasks]) => sum + tasks.length, 0)
    : 0;

  return (
    <div className="min-h-screen bg-base-950 flex">
      {/* Skip to main content link for accessibility */}
      <SkipLink targetId="main-content" />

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
        <TopBar
          activeAgents={activeAgentsCount}
          totalAgents={agents?.length || 0}
          pendingTasks={tasksInQueue}
          onMenuToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          onNewTask={() => setShowCreateTask(true)}
          showMenuButton={true}
        />

        {/* Mobile Stats Bar */}
        <div className="md:hidden flex items-center justify-around py-3 bg-base-900 border-b border-base-800">
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold text-emerald-400">{activeAgentsCount}</span>
            <span className="text-xs text-base-500 uppercase">Active</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold text-amber-400">{tasksInQueue}</span>
            <span className="text-xs text-base-500 uppercase">Pending</span>
          </div>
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

      {/* Mobile Floating Action Button - hidden when any modal is open */}
      {!selectedTaskId && !showCreateTask && !selectedAgent && (
        <FloatingActionButton
          onClick={() => setShowCreateTask(true)}
          label="Create new task"
        />
      )}

      {/* Keyboard Shortcuts Help Modal */}
      <KeyboardShortcutsModal
        isOpen={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />
    </div>
  );
}

export default DashboardPage;
