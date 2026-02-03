/**
 * Admin Dashboard - TimeFlow-inspired overview page
 * 
 * Features:
 * - Stats cards with icons
 * - Agent status list
 * - Task distribution chart
 * - Quick action buttons
 */

import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { 
  LayoutDashboard, 
  Bot, 
  ClipboardList, 
  Zap, 
  CheckCircle2, 
  TrendingUp,
  Users,
  Settings,
  FileText,
  Wrench
} from "lucide-react";
import { cn } from "../../lib/utils";
import { useAgents, useTasks } from "../../hooks";
import { AdminLayout } from "./AdminLayout";

export function AdminDashboard() {
  const { data: agents, loading: agentsLoading } = useAgents();
  const { data: tasks, loading: tasksLoading } = useTasks();

  // Calculate stats
  const stats = {
    totalAgents: agents?.length || 0,
    activeAgents: agents?.filter((a) => a.status === "active").length || 0,
    totalTasks: tasks?.length || 0,
    pendingTasks: tasks?.filter((t) => t.status === "inbox" || t.status === "assigned").length || 0,
    inProgressTasks: tasks?.filter((t) => t.status === "in_progress").length || 0,
    completedTasks: tasks?.filter((t) => t.status === "done").length || 0,
  };

  const isLoading = agentsLoading || tasksLoading;

  return (
    <AdminLayout
      title="Overview"
      description="System status and quick actions"
      icon={<LayoutDashboard className="w-6 h-6 text-accent-500" />}
    >
      <div className="space-y-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard
            title="Total Agents"
            value={stats.totalAgents}
            subtitle={`${stats.activeAgents} active`}
            icon={<Bot className="w-5 h-5" />}
            iconColor="text-blue-400"
            iconBg="bg-blue-500/10"
            loading={isLoading}
          />
          <StatCard
            title="Total Tasks"
            value={stats.totalTasks}
            subtitle={`${stats.pendingTasks} pending`}
            icon={<ClipboardList className="w-5 h-5" />}
            iconColor="text-purple-400"
            iconBg="bg-purple-500/10"
            loading={isLoading}
          />
          <StatCard
            title="In Progress"
            value={stats.inProgressTasks}
            subtitle="tasks being worked on"
            icon={<Zap className="w-5 h-5" />}
            iconColor="text-amber-400"
            iconBg="bg-amber-500/10"
            loading={isLoading}
          />
          <StatCard
            title="Completed"
            value={stats.completedTasks}
            subtitle="tasks done"
            icon={<CheckCircle2 className="w-5 h-5" />}
            iconColor="text-emerald-400"
            iconBg="bg-emerald-500/10"
            loading={isLoading}
          />
          <StatCard
            title="Completion Rate"
            value={
              stats.totalTasks > 0
                ? Math.round((stats.completedTasks / stats.totalTasks) * 100)
                : 0
            }
            subtitle="percent"
            icon={<TrendingUp className="w-5 h-5" />}
            iconColor="text-cyan-400"
            iconBg="bg-cyan-500/10"
            loading={isLoading}
            suffix="%"
          />
          <StatCard
            title="Avg Tasks/Agent"
            value={
              stats.totalAgents > 0
                ? Math.round((stats.totalTasks / stats.totalAgents) * 10) / 10
                : 0
            }
            subtitle="tasks per agent"
            icon={<Bot className="w-5 h-5" />}
            iconColor="text-rose-400"
            iconBg="bg-rose-500/10"
            loading={isLoading}
          />
        </div>

        {/* Quick Actions */}
        <div className="bg-base-900 rounded-xl border border-base-800 p-6">
          <h2 className="text-lg font-semibold text-base-100 mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <QuickAction to="/admin/users" icon={<Users className="w-5 h-5" />} label="Manage Users" />
            <QuickAction to="/admin/agents" icon={<Bot className="w-5 h-5" />} label="Manage Agents" />
            <QuickAction to="/admin/skills" icon={<Wrench className="w-5 h-5" />} label="Manage Skills" />
            <QuickAction to="/admin/config" icon={<Settings className="w-5 h-5" />} label="System Config" />
          </div>
        </div>

        {/* Two Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Agent Status */}
          <div className="bg-base-900 rounded-xl border border-base-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-base-100">Agent Status</h2>
              <Link to="/admin/agents" className="text-sm text-accent-400 hover:text-accent-300">
                View all →
              </Link>
            </div>
            {isLoading ? (
              <div className="space-y-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-12 bg-base-800 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : agents?.length === 0 ? (
              <EmptyState message="No agents configured" />
            ) : (
              <div className="space-y-2">
                {agents?.slice(0, 5).map((agent) => (
                  <div
                    key={agent.id}
                    className="flex items-center justify-between p-3 bg-base-800/50 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-base-700 flex items-center justify-center text-lg">
                        {agent.avatar_emoji}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-base-100">{agent.name}</div>
                        <div className="text-xs text-base-500">{agent.role}</div>
                      </div>
                    </div>
                    <StatusBadge status={agent.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Task Distribution */}
          <div className="bg-base-900 rounded-xl border border-base-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-base-100">Task Distribution</h2>
              <Link to="/" className="text-sm text-accent-400 hover:text-accent-300">
                View board →
              </Link>
            </div>
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-8 bg-base-800 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <ProgressBar
                  label="Pending"
                  value={stats.pendingTasks}
                  max={stats.totalTasks}
                  color="amber"
                />
                <ProgressBar
                  label="In Progress"
                  value={stats.inProgressTasks}
                  max={stats.totalTasks}
                  color="blue"
                />
                <ProgressBar
                  label="Completed"
                  value={stats.completedTasks}
                  max={stats.totalTasks}
                  color="emerald"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

// ============================================================================
// Sub-components
// ============================================================================

interface StatCardProps {
  title: string;
  value: number;
  subtitle: string;
  icon: ReactNode;
  iconColor: string;
  iconBg: string;
  loading?: boolean;
  suffix?: string;
}

function StatCard({ title, value, subtitle, icon, iconColor, iconBg, loading, suffix = "" }: StatCardProps) {
  return (
    <div className="bg-base-900 rounded-xl border border-base-800 p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-base-400">{title}</span>
        <div className={cn("p-2 rounded-lg", iconBg, iconColor)}>{icon}</div>
      </div>
      {loading ? (
        <div className="h-9 w-20 bg-base-800 rounded animate-pulse" />
      ) : (
        <div className="text-3xl font-bold text-base-100">
          {value}
          {suffix}
        </div>
      )}
      <div className="text-xs text-base-500 mt-1">{subtitle}</div>
    </div>
  );
}

interface QuickActionProps {
  to: string;
  icon: ReactNode;
  label: string;
}

function QuickAction({ to, icon, label }: QuickActionProps) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 p-3 bg-base-800/50 rounded-lg border border-base-700 hover:border-base-600 hover:bg-base-800 transition-all group"
    >
      <div className="text-base-400 group-hover:text-accent-400 transition-colors">{icon}</div>
      <span className="text-sm font-medium text-base-200">{label}</span>
    </Link>
  );
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; text: string; dot: string }> = {
    active: { bg: "bg-emerald-500/10", text: "text-emerald-400", dot: "bg-emerald-400" },
    idle: { bg: "bg-amber-500/10", text: "text-amber-400", dot: "bg-amber-400" },
    offline: { bg: "bg-base-700", text: "text-base-400", dot: "bg-base-500" },
    blocked: { bg: "bg-rose-500/10", text: "text-rose-400", dot: "bg-rose-400" },
  };

  const c = config[status] || config.offline;

  return (
    <span className={cn("flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium", c.bg, c.text)}>
      <span className={cn("w-1.5 h-1.5 rounded-full", c.dot)} />
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

interface ProgressBarProps {
  label: string;
  value: number;
  max: number;
  color: "emerald" | "blue" | "amber" | "rose";
}

function ProgressBar({ label, value, max, color }: ProgressBarProps) {
  const percent = max > 0 ? (value / max) * 100 : 0;
  const colors = {
    emerald: "bg-emerald-500",
    blue: "bg-blue-500",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
  };

  return (
    <div>
      <div className="flex justify-between text-sm mb-2">
        <span className="text-base-400">{label}</span>
        <span className="font-medium text-base-200">{value}</span>
      </div>
      <div className="h-2 bg-base-800 rounded-full overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all duration-500", colors[color])}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <div className="w-12 h-12 rounded-full bg-base-800 flex items-center justify-center mb-3">
        <FileText className="w-6 h-6 text-base-600" />
      </div>
      <p className="text-sm text-base-500">{message}</p>
    </div>
  );
}

export default AdminDashboard;
