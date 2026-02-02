/**
 * Admin dashboard overview page.
 */

import { useAgents, useTasks } from "../../hooks";
import { AdminLayout } from "./AdminLayout";
import { Skeleton } from "../../components/LoadingStates";

export function AdminDashboard() {
  const { data: agents, loading: agentsLoading } = useAgents();
  const { data: tasks, loading: tasksLoading } = useTasks();
  
  // Calculate stats
  const stats = {
    totalAgents: agents?.length || 0,
    activeAgents: agents?.filter(a => a.status === "active").length || 0,
    totalTasks: tasks?.length || 0,
    pendingTasks: tasks?.filter(t => t.status === "inbox" || t.status === "assigned").length || 0,
    inProgressTasks: tasks?.filter(t => t.status === "in_progress").length || 0,
    completedTasks: tasks?.filter(t => t.status === "done").length || 0,
  };
  
  const isLoading = agentsLoading || tasksLoading;
  
  return (
    <AdminLayout title="Admin Overview">
      <div className="space-y-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard
            title="Total Agents"
            value={stats.totalAgents}
            subtitle={`${stats.activeAgents} active`}
            icon="🤖"
            loading={isLoading}
          />
          <StatCard
            title="Total Tasks"
            value={stats.totalTasks}
            subtitle={`${stats.pendingTasks} pending`}
            icon="📋"
            loading={isLoading}
          />
          <StatCard
            title="In Progress"
            value={stats.inProgressTasks}
            subtitle="tasks being worked on"
            icon="⚡"
            loading={isLoading}
          />
          <StatCard
            title="Completed"
            value={stats.completedTasks}
            subtitle="tasks done"
            icon="✅"
            loading={isLoading}
          />
          <StatCard
            title="Completion Rate"
            value={stats.totalTasks > 0 
              ? Math.round((stats.completedTasks / stats.totalTasks) * 100) 
              : 0}
            subtitle="percent"
            icon="📈"
            loading={isLoading}
            suffix="%"
          />
          <StatCard
            title="Avg Tasks/Agent"
            value={stats.totalAgents > 0 
              ? Math.round(stats.totalTasks / stats.totalAgents * 10) / 10 
              : 0}
            subtitle="tasks per agent"
            icon="📊"
            loading={isLoading}
          />
        </div>
        
        {/* Quick Actions */}
        <div className="bg-[--color-bg-card] rounded-lg border border-[--color-border] p-4">
          <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
          <div className="flex flex-wrap gap-3">
            <QuickAction href="/admin/users" icon="👥" label="Manage Users" />
            <QuickAction href="/admin/agents" icon="🤖" label="Manage Agents" />
            <QuickAction href="/admin/config" icon="⚙️" label="System Config" />
            <QuickAction href="/admin/audit" icon="📋" label="View Audit Log" />
          </div>
        </div>
        
        {/* Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Agent Status */}
          <div className="bg-[--color-bg-card] rounded-lg border border-[--color-border] p-4">
            <h2 className="text-lg font-semibold mb-4">Agent Status</h2>
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : agents?.length === 0 ? (
              <p className="text-[--color-text-muted] text-sm">No agents configured</p>
            ) : (
              <div className="space-y-2">
                {agents?.slice(0, 5).map((agent) => (
                  <div 
                    key={agent.id}
                    className="flex items-center justify-between p-2 bg-[--color-bg-main] rounded-md"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{agent.avatar_emoji}</span>
                      <span className="font-medium">{agent.name}</span>
                    </div>
                    <StatusBadge status={agent.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
          
          {/* Task Distribution */}
          <div className="bg-[--color-bg-card] rounded-lg border border-[--color-border] p-4">
            <h2 className="text-lg font-semibold mb-4">Task Distribution</h2>
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
              </div>
            ) : (
              <div className="space-y-3">
                <ProgressBar 
                  label="Pending" 
                  value={stats.pendingTasks} 
                  max={stats.totalTasks} 
                  color="yellow"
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
                  color="green"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

interface StatCardProps {
  title: string;
  value: number;
  subtitle: string;
  icon: string;
  loading?: boolean;
  suffix?: string;
}

function StatCard({ title, value, subtitle, icon, loading, suffix = "" }: StatCardProps) {
  return (
    <div className="bg-[--color-bg-card] rounded-lg border border-[--color-border] p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-[--color-text-secondary]">{title}</span>
        <span className="text-xl">{icon}</span>
      </div>
      {loading ? (
        <Skeleton className="h-8 w-20" />
      ) : (
        <div className="text-3xl font-bold">{value}{suffix}</div>
      )}
      <div className="text-xs text-[--color-text-muted] mt-1">{subtitle}</div>
    </div>
  );
}

function QuickAction({ href, icon, label }: { href: string; icon: string; label: string }) {
  return (
    <a
      href={href}
      className="flex items-center gap-2 px-4 py-2 bg-[--color-bg-main] rounded-md 
               hover:bg-[--color-border] transition-colors"
    >
      <span>{icon}</span>
      <span className="text-sm font-medium">{label}</span>
    </a>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    active: "bg-green-100 text-green-700",
    idle: "bg-yellow-100 text-yellow-700",
    offline: "bg-gray-100 text-gray-700",
    blocked: "bg-red-100 text-red-700",
  };
  
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs capitalize ${colors[status] || colors.offline}`}>
      {status}
    </span>
  );
}

interface ProgressBarProps {
  label: string;
  value: number;
  max: number;
  color: "green" | "blue" | "yellow" | "red";
}

function ProgressBar({ label, value, max, color }: ProgressBarProps) {
  const percent = max > 0 ? (value / max) * 100 : 0;
  const colors = {
    green: "bg-green-500",
    blue: "bg-blue-500",
    yellow: "bg-yellow-500",
    red: "bg-red-500",
  };
  
  return (
    <div>
      <div className="flex justify-between text-sm mb-1">
        <span className="text-[--color-text-secondary]">{label}</span>
        <span className="font-medium">{value}</span>
      </div>
      <div className="h-2 bg-[--color-bg-main] rounded-full overflow-hidden">
        <div 
          className={`h-full ${colors[color]} transition-all`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export default AdminDashboard;
