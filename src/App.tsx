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
import { useAgents, useTasks } from "./hooks";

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

  const { data: agents } = useAgents();
  const { data: tasks } = useTasks();

  // Update clock every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), CLOCK_UPDATE_INTERVAL);
    return () => clearInterval(timer);
  }, []);

  const activeAgentsCount =
    agents?.filter((a) => {
      if (a.status === "active") return true;
      if (a.last_heartbeat && Date.now() - new Date(a.last_heartbeat).getTime() < HEARTBEAT_TIMEOUT_MS) return true;
      return false;
    }).length || 0;

  const tasksInQueue = tasks?.filter((t) => t.status !== "done").length || 0;

  return (
    <div className="min-h-screen bg-[--color-bg-main] flex">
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

function Header({ activeAgentsCount, tasksInQueue, currentTime, onCreateTask }: HeaderProps) {
  return (
    <header className="h-16 bg-[--color-bg-card] border-b border-[--color-border] flex items-center justify-between px-6">
      <div className="flex items-center gap-8">
        <h1 className="text-xl font-bold tracking-tight">MISSION CONTROL</h1>

        <div className="flex items-center gap-6 text-sm">
          <StatDisplay value={activeAgentsCount} label="Agents Active" />
          <StatDisplay value={tasksInQueue} label="Tasks in Queue" />
        </div>
        
        {/* Create Task Button */}
        <button
          onClick={onCreateTask}
          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium 
                   rounded-md transition-colors flex items-center gap-1"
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
      <span className="text-3xl font-light mono">{value}</span>
      <span className="text-[--color-text-secondary] uppercase text-xs tracking-wide">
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
      <div className="text-2xl font-light mono">{formatClockTime(time)}</div>
      <div className="text-xs text-[--color-text-muted] tracking-wide">
        {formatClockDate(time)}
      </div>
    </div>
  );
}

function OnlineIndicator() {
  return (
    <div className="flex items-center gap-2">
      <div className="w-2 h-2 rounded-full bg-[--color-status-online] status-pulse" />
      <span className="text-sm font-medium text-[--color-status-online]">ONLINE</span>
    </div>
  );
}

export default App;
