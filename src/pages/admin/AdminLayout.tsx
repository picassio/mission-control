/**
 * Admin Layout - TimeFlow-inspired clean design
 *
 * Features:
 * - Clean sidebar navigation
 * - Accent colored icons
 * - Active state highlighting
 * - User info in footer
 * - Mobile-responsive with collapsible sidebar
 */

import { ReactNode, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  LayoutDashboard,
  Users,
  Bot,
  Wrench,
  Settings,
  FileText,
  ChevronRight,
  Menu,
  X,
  BookOpen,
  ScrollText,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { useAuthStore } from "../../stores/authStore";

interface AdminLayoutProps {
  children: ReactNode;
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
}

const NAV_ITEMS = [
  { path: "/admin", label: "Overview", icon: LayoutDashboard },
  { path: "/admin/users", label: "Users", icon: Users },
  { path: "/admin/agents", label: "Agents", icon: Bot },
  { path: "/admin/skills", label: "Skills", icon: Wrench },
  { path: "/admin/bootstrap", label: "Bootstrap Files", icon: BookOpen },
  { path: "/admin/config", label: "Config", icon: Settings },
  { path: "/admin/logs", label: "Logs", icon: ScrollText },
  { path: "/admin/audit", label: "Audit Log", icon: FileText },
];

export function AdminLayout({
  children,
  title,
  description,
  icon,
  actions,
}: AdminLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isActive = (path: string) => {
    if (path === "/admin") return location.pathname === "/admin";
    return location.pathname.startsWith(path);
  };

  // Get breadcrumb path
  const getBreadcrumb = () => {
    const current = NAV_ITEMS.find(
      (item) => isActive(item.path) && item.path !== "/admin",
    );
    if (current) return current.label;
    return null;
  };

  const breadcrumb = getBreadcrumb();

  // Close sidebar when navigating on mobile
  const handleNavClick = () => {
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-base-950 flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed lg:static inset-y-0 left-0 z-50 w-64 bg-base-900 border-r border-base-800 flex flex-col transform transition-transform duration-200 ease-in-out lg:transform-none",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        {/* Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-base-800">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-2 text-base-400 hover:text-base-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium">Back to Dashboard</span>
          </button>
          {/* Close button on mobile */}
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-2 text-base-400 hover:text-base-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-base-500 mb-3 px-3">
            Administration
          </div>
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    onClick={handleNavClick}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                      active
                        ? "bg-accent-500 text-white"
                        : "text-base-400 hover:bg-base-800 hover:text-base-100",
                    )}
                  >
                    <Icon className={cn("w-4 h-4", active && "text-white")} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-base-800">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-accent-500/20 flex items-center justify-center">
              <span className="text-sm font-medium text-accent-400">
                {user?.name?.charAt(0) || user?.email?.charAt(0) || "A"}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-base-200 truncate">
                {user?.name || "Admin"}
              </div>
              <div className="text-xs text-base-500 truncate">
                {user?.email}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-16 bg-base-900 border-b border-base-800 flex items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-3">
            {/* Mobile menu button */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-base-400 hover:text-base-100 transition-colors"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-sm">
              <Link
                to="/admin"
                className="text-base-400 hover:text-base-200 transition-colors"
              >
                Admin
              </Link>
              {breadcrumb && (
                <>
                  <ChevronRight className="w-4 h-4 text-base-600" />
                  <span className="text-base-200 font-medium">
                    {breadcrumb}
                  </span>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-auto p-6">
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-3 mb-1">
                {icon && (
                  <div className="p-2 rounded-lg bg-accent-500/10">{icon}</div>
                )}
                <h1 className="text-2xl sm:text-3xl font-bold text-base-100">
                  {title}
                </h1>
              </div>
              {description && <p className="text-base-400">{description}</p>}
            </div>
            {actions && (
              <div className="flex items-center gap-3">{actions}</div>
            )}
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
