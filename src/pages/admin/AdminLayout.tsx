/**
 * Admin layout with sidebar navigation.
 */

import { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore";
import { UserMenu } from "../../components/UserMenu";
import { Breadcrumbs } from "../../components/Breadcrumbs";

interface AdminLayoutProps {
  children: ReactNode;
  title: string;
}

export function AdminLayout({ children, title }: AdminLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  
  const navItems = [
    { path: "/admin", label: "Overview", icon: "📊" },
    { path: "/admin/users", label: "Users", icon: "👥" },
    { path: "/admin/agents", label: "Agents", icon: "🤖" },
    { path: "/admin/config", label: "Config", icon: "⚙️" },
    { path: "/admin/audit", label: "Audit Log", icon: "📋" },
  ];
  
  const isActive = (path: string) => {
    if (path === "/admin") return location.pathname === "/admin";
    return location.pathname.startsWith(path);
  };
  
  return (
    <div className="min-h-screen bg-[--color-bg-main] flex">
      {/* Sidebar */}
      <aside className="w-64 bg-[--color-sidebar-bg] border-r border-[--color-border] flex flex-col">
        {/* Header */}
        <div className="h-16 flex items-center px-4 border-b border-[--color-border]">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-2 text-[--color-text-primary] hover:text-blue-600 transition-colors"
          >
            <span className="text-xl">←</span>
            <span className="font-semibold">Back to Dashboard</span>
          </button>
        </div>
        
        {/* Navigation */}
        <nav className="flex-1 p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-[--color-text-muted] mb-3">
            Administration
          </div>
          <ul className="space-y-1">
            {navItems.map((item) => (
              <li key={item.path}>
                <Link
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                    isActive(item.path)
                      ? "bg-blue-600 text-white"
                      : "text-[--color-text-secondary] hover:bg-[--color-bg-main] hover:text-[--color-text-primary]"
                  }`}
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        
        {/* Footer */}
        <div className="p-4 border-t border-[--color-border]">
          <div className="text-xs text-[--color-text-muted]">
            Logged in as
          </div>
          <div className="text-sm font-medium truncate">
            {user?.name || user?.email}
          </div>
        </div>
      </aside>
      
      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-16 bg-[--color-bg-card] border-b border-[--color-border] flex items-center justify-between px-6">
          <h1 className="text-xl font-semibold">{title}</h1>
          <UserMenu />
        </header>
        
        {/* Content */}
        <main className="flex-1 overflow-auto p-6">
          <Breadcrumbs />
          {children}
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
