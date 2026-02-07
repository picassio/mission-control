/**
 * TopBar Component - TimeFlow-inspired header
 * 
 * Features:
 * - Logo with accent color
 * - Stats display (agents, tasks)
 * - New Task button
 * - Clock display
 * - Online indicator
 * - Admin link
 * - Theme toggle
 * - User menu
 */

import { memo, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Menu, 
  Plus, 
  Settings, 
  Bot, 
  ClipboardList,
  Wifi,
  FileText,
  MessageSquare
} from "lucide-react";
import { cn } from "../lib/utils";
import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "./UserMenu";
import { useIsAdmin } from "../stores/authStore";
import { formatClockTime, formatClockDate } from "../lib/utils";

interface TopBarProps {
  activeAgents: number;
  totalAgents?: number;
  pendingTasks: number;
  onMenuToggle?: () => void;
  onNewTask?: () => void;
  showMenuButton?: boolean;
}

export const TopBar = memo(function TopBar({
  activeAgents,
  pendingTasks,
  onMenuToggle,
  onNewTask,
  showMenuButton = false,
}: TopBarProps) {
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();

  return (
    <header className="h-16 bg-base-900 border-b border-base-800 px-4 sm:px-6 flex items-center justify-between">
      {/* Left Section */}
      <div className="flex items-center gap-4">
        {/* Mobile menu toggle */}
        {showMenuButton && (
          <button
            onClick={onMenuToggle}
            className="lg:hidden p-2 text-base-400 hover:text-base-100 hover:bg-base-800 rounded-lg transition-colors"
            aria-label="Toggle menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-accent-500 flex items-center justify-center shadow-lg shadow-accent-500/20">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              className="text-base-950"
            >
              <circle cx="12" cy="12" r="10" />
              <circle cx="12" cy="12" r="3" />
              <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
            </svg>
          </div>
          <div className="hidden sm:block">
            <h1 className="text-lg font-bold text-base-100">Mission</h1>
            <p className="text-xs text-base-500 -mt-0.5">Control</p>
          </div>
        </div>

        {/* Stats */}
        <div className="hidden md:flex items-center gap-6 ml-6 pl-6 border-l border-base-800">
          <StatBadge
            icon={<Bot className="w-4 h-4" />}
            value={activeAgents}
            label="Active Agents"
            color="emerald"
          />
          <StatBadge
            icon={<ClipboardList className="w-4 h-4" />}
            value={pendingTasks}
            label="Tasks Pending"
            color="amber"
          />
        </div>

        {/* New Task Button */}
        <button
          onClick={onNewTask}
          className="flex items-center gap-2 px-4 py-2 bg-accent-500 hover:bg-accent-600 text-base-950 font-medium text-sm rounded-lg transition-colors ml-4"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">New Task</span>
        </button>
      </div>

      {/* Right Section */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Documents Link */}
        <button
          onClick={() => navigate("/documents")}
          className="hidden sm:flex items-center gap-2 px-3 py-2 text-base-400 hover:text-base-100 hover:bg-base-800 rounded-lg transition-colors"
          title="View agent documents"
        >
          <FileText className="w-4 h-4" />
          <span className="text-sm">Docs</span>
        </button>

        {/* Agent Chat Link */}
        <button
          onClick={() => navigate("/agent-chat")}
          className="hidden sm:flex items-center gap-2 px-3 py-2 text-base-400 hover:text-base-100 hover:bg-base-800 rounded-lg transition-colors"
          title="Agent coordination chat"
        >
          <MessageSquare className="w-4 h-4" />
          <span className="text-sm">Chat</span>
        </button>

        {/* Admin Link */}
        {isAdmin && (
          <button
            onClick={() => navigate("/admin")}
            className="hidden sm:flex items-center gap-2 px-3 py-2 text-base-400 hover:text-base-100 hover:bg-base-800 rounded-lg transition-colors"
          >
            <Settings className="w-4 h-4" />
            <span className="text-sm">Admin</span>
          </button>
        )}

        {/* Clock */}
        <div className="hidden lg:block">
          <ClockDisplay />
        </div>

        {/* Online Indicator */}
        <OnlineIndicator />

        {/* Theme Toggle */}
        <ThemeToggle />

        {/* User Menu */}
        <UserMenu />
      </div>
    </header>
  );
});

// ============================================================================
// Sub-components
// ============================================================================

interface StatBadgeProps {
  icon: React.ReactNode;
  value: number;
  label: string;
  color: "emerald" | "amber" | "blue" | "rose";
}

function StatBadge({ icon, value, label, color }: StatBadgeProps) {
  const colors = {
    emerald: "bg-emerald-500/10 text-emerald-400",
    amber: "bg-amber-500/10 text-amber-400",
    blue: "bg-blue-500/10 text-blue-400",
    rose: "bg-rose-500/10 text-rose-400",
  };

  return (
    <div className="flex items-center gap-2">
      <div className={cn("p-2 rounded-lg", colors[color])}>
        {icon}
      </div>
      <div>
        <div className="text-lg font-bold text-base-100 leading-none">{value}</div>
        <div className="text-[10px] text-base-500 uppercase tracking-wider">{label}</div>
      </div>
    </div>
  );
}

const ClockDisplay = memo(function ClockDisplay() {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex items-center gap-3 px-3 py-1.5 bg-base-800/50 rounded-lg border border-base-700">
      <div className="text-right">
        <div className="text-sm font-mono font-bold text-base-100 tabular-nums">
          {formatClockTime(time)}
        </div>
        <div className="text-[10px] text-base-500 uppercase tracking-wider">
          {formatClockDate(time)}
        </div>
      </div>
    </div>
  );
});

const OnlineIndicator = memo(function OnlineIndicator() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium",
        isOnline
          ? "bg-emerald-500/10 text-emerald-400"
          : "bg-rose-500/10 text-rose-400"
      )}
    >
      <Wifi className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">{isOnline ? "Online" : "Offline"}</span>
    </div>
  );
});

export default TopBar;
