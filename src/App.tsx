/**
 * Main application component (legacy - used for testing).
 * The actual app uses RouterProvider in main.tsx.
 */

import { useState, useEffect } from "react";
import { AgentsSidebar } from "./components/AgentsSidebar";
import { MissionQueue } from "./components/MissionQueue";
import { LiveFeed } from "./components/LiveFeed";
import { TaskDetail } from "./components/TaskDetail";
import { AuthWrapper } from "./components/AuthWrapper";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { UserMenu } from "./components/UserMenu";
import { CreateTaskModal } from "./components/CreateTaskModal";
import { formatClockTime, formatClockDate } from "./lib/utils";
import { useAgents, useKanban } from "./hooks";
import {
  initRealtimeSubscriptions,
  cleanupRealtimeSubscriptions,
  startVisibilityHandler,
  stopVisibilityHandler,
} from "./lib/realtimeManager";

const CLOCK_UPDATE_INTERVAL = 1000;
const HEARTBEAT_TIMEOUT_MS = 20 * 60 * 1000; // 20 minutes

function App() {
  return (
    <ErrorBoundary>
      <AuthWrapper>
        <Dashboard />
      </AuthWrapper>
    </ErrorBoundary>
  );
}

function Dashboard() {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [showCreateTask, setShowCreateTask] = useState(false);

  const { data: agents, loading: _agentsLoading } = useAgents();
  const { data: kanban } = useKanban();

  // Initialize realtime subscriptions and visibility handler
  useEffect(() => {
    initRealtimeSubscriptions();
    startVisibilityHandler();
    return () => {
      cleanupRealtimeSubscriptions();
      stopVisibilityHandler();
    };
  }, []);

  // Update clock every second
  useEffect(() => {
    const timer = setInterval(
      () => setCurrentTime(new Date()),
      CLOCK_UPDATE_INTERVAL,
    );
    return () => clearInterval(timer);
  }, []);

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
        .filter(([s]) => s !== "done" && s !== "archived")
        .reduce((sum, [, t]) => sum + t.length, 0)
    : 0;

  return (
    <div className="min-h-screen bg-base-950 flex">
      {/* Left Sidebar - Agents */}
      <AgentsSidebar agents={agents || []} />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <Header
          activeAgentsCount={activeAgentsCount}
          tasksInQueue={tasksInQueue}
          currentTime={currentTime}
          onCreateTask={() => setShowCreateTask(true)}
        />

        {/* Content Area */}
        <div className="flex-1 flex overflow-hidden">
          <MissionQueue onTaskSelect={setSelectedTaskId} />
          <LiveFeed />
        </div>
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
    </div>
  );
}

interface HeaderProps {
  activeAgentsCount: number;
  tasksInQueue: number;
  currentTime: Date;
  onCreateTask: () => void;
}

function Header({
  activeAgentsCount,
  tasksInQueue,
  currentTime,
  onCreateTask,
}: HeaderProps) {
  return (
    <header className="h-16 bg-base-900 border-b border-base-800 flex items-center justify-between px-6">
      <div className="flex items-center gap-8">
        <h1 className="text-xl font-bold tracking-tight text-base-100">
          MISSION CONTROL
        </h1>

        <div className="flex items-center gap-6 text-sm">
          <StatDisplay value={activeAgentsCount} label="Agents Active" />
          <StatDisplay value={tasksInQueue} label="Tasks in Queue" />
        </div>

        {/* Create Task Button */}
        <button
          onClick={onCreateTask}
          className="px-3 py-1.5 bg-accent-500 hover:bg-accent-600 text-base-950 text-sm font-medium 
                   rounded-lg transition-colors flex items-center gap-1"
        >
          <span>+</span>
          <span className="hidden sm:inline">New Task</span>
        </button>
      </div>

      <div className="flex items-center gap-4">
        <Clock time={currentTime} />
        <OnlineIndicator />
        <UserMenu />
      </div>
    </header>
  );
}

interface StatDisplayProps {
  value: number;
  label: string;
}

function StatDisplay({ value, label }: StatDisplayProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-3xl font-light mono text-base-100">{value}</span>
      <span className="text-base-400 uppercase text-xs tracking-wide">
        {label}
      </span>
    </div>
  );
}

interface ClockProps {
  time: Date;
}

function Clock({ time }: ClockProps) {
  return (
    <div className="text-right">
      <div className="text-2xl font-light mono text-base-100">
        {formatClockTime(time)}
      </div>
      <div className="text-xs text-base-500 tracking-wide">
        {formatClockDate(time)}
      </div>
    </div>
  );
}

function OnlineIndicator() {
  return (
    <div className="flex items-center gap-2">
      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
      <span className="text-sm font-medium text-emerald-400">ONLINE</span>
    </div>
  );
}

export default App;
