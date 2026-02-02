/**
 * Main dashboard page - the command center view.
 */

import { useState, useEffect } from "react";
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
import type { Agent } from "../lib/database.types";
import { formatClockTime, formatClockDate } from "../lib/utils";
import { useIsAdmin } from "../stores/authStore";

const CLOCK_UPDATE_INTERVAL = 1000;
const HEARTBEAT_TIMEOUT_MS = 20 * 60 * 1000; // 20 minutes

export function DashboardPage() {
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const { data: agents } = useAgents();
  const { data: tasks } = useTasks();

  // Update clock every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), CLOCK_UPDATE_INTERVAL);
    return () => clearInterval(timer);
  }, []);

  // Responsive sidebar collapse
  useEffect(() => {
    const handleResize = () => {
      setSidebarCollapsed(window.innerWidth < 768);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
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
      {/* Left Sidebar - Agents (collapsible on mobile) */}
      <div className={`${sidebarCollapsed ? "hidden" : "block"} md:block`}>
        <AgentsSidebar 
          agents={agents || []} 
          onAgentSelect={setSelectedAgent}
        />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-[--color-bg-card] border-b border-[--color-border] flex items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-4 md:gap-8">
            {/* Mobile menu toggle */}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="md:hidden p-2 hover:bg-[--color-bg-main] rounded-md"
            >
              ☰
            </button>
            
            <h1 className="text-lg md:text-xl font-bold tracking-tight">MISSION CONTROL</h1>

            <div className="hidden sm:flex items-center gap-6 text-sm">
              <StatDisplay value={activeAgentsCount} label="Agents Active" />
              <StatDisplay value={tasksInQueue} label="Tasks in Queue" />
            </div>
            
            {/* Create Task Button */}
            <button
              onClick={() => setShowCreateTask(true)}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium 
                       rounded-md transition-colors flex items-center gap-1"
            >
              <span>+</span>
              <span className="hidden sm:inline">New Task</span>
            </button>
          </div>

          <div className="flex items-center gap-2 md:gap-4">
            {/* Admin link */}
            {isAdmin && (
              <button
                onClick={() => navigate("/admin")}
                className="hidden sm:flex px-3 py-1.5 text-sm text-[--color-text-secondary] 
                         hover:text-[--color-text-primary] hover:bg-[--color-bg-main] 
                         rounded-md transition-colors items-center gap-1"
              >
                🛠️ Admin
              </button>
            )}
            
            <div className="hidden md:block">
              <Clock time={currentTime} />
            </div>
            <OnlineIndicator />
            <UserMenu />
          </div>
        </header>

        {/* Mobile Stats Bar */}
        <div className="sm:hidden flex items-center justify-around py-2 bg-[--color-bg-card] border-b border-[--color-border]">
          <StatDisplay value={activeAgentsCount} label="Active" />
          <StatDisplay value={tasksInQueue} label="In Queue" />
        </div>

        {/* Content Area */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          <MissionQueue onTaskSelect={setSelectedTaskId} />
          <div className="hidden lg:block">
            <LiveFeed />
          </div>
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
    </div>
  );
}

interface StatDisplayProps {
  value: number;
  label: string;
}

function StatDisplay({ value, label }: StatDisplayProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-2xl md:text-3xl font-light mono">{value}</span>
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
      <div className="text-xl md:text-2xl font-light mono">{formatClockTime(time)}</div>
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
      <span className="hidden sm:inline text-sm font-medium text-[--color-status-online]">ONLINE</span>
    </div>
  );
}

export default DashboardPage;
