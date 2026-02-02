/**
 * Mobile bottom navigation bar.
 */

import { useLocation, useNavigate } from "react-router-dom";
import { useIsAdmin } from "../stores/authStore";

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
}

const HomeIcon = ({ active }: { active: boolean }) => (
  <svg
    className={`w-6 h-6 ${active ? "text-[--color-accent-primary]" : ""}`}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={active ? 2.5 : 2}
      d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
    />
  </svg>
);

const TasksIcon = ({ active }: { active: boolean }) => (
  <svg
    className={`w-6 h-6 ${active ? "text-[--color-accent-primary]" : ""}`}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={active ? 2.5 : 2}
      d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
    />
  </svg>
);

const AgentsIcon = ({ active }: { active: boolean }) => (
  <svg
    className={`w-6 h-6 ${active ? "text-[--color-accent-primary]" : ""}`}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={active ? 2.5 : 2}
      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
    />
  </svg>
);

const AdminIcon = ({ active }: { active: boolean }) => (
  <svg
    className={`w-6 h-6 ${active ? "text-[--color-accent-primary]" : ""}`}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={active ? 2.5 : 2}
      d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
    />
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={active ? 2.5 : 2}
      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
    />
  </svg>
);

const ProfileIcon = ({ active }: { active: boolean }) => (
  <svg
    className={`w-6 h-6 ${active ? "text-[--color-accent-primary]" : ""}`}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={active ? 2.5 : 2}
      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
    />
  </svg>
);

export function MobileNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();

  const navItems: NavItem[] = [
    {
      path: "/",
      label: "Home",
      icon: <HomeIcon active={location.pathname === "/"} />,
    },
    {
      path: "/tasks",
      label: "Tasks",
      icon: <TasksIcon active={location.pathname.startsWith("/tasks")} />,
    },
    {
      path: "/agents",
      label: "Agents",
      icon: <AgentsIcon active={location.pathname.startsWith("/agents")} />,
    },
    ...(isAdmin
      ? [
          {
            path: "/admin",
            label: "Admin",
            icon: <AdminIcon active={location.pathname.startsWith("/admin")} />,
          },
        ]
      : []),
    {
      path: "/settings",
      label: "Settings",
      icon: <ProfileIcon active={location.pathname.startsWith("/settings")} />,
    },
  ];

  const isActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname.startsWith(path);
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 md:hidden bg-[--color-bg-card]/95 backdrop-blur-lg border-t border-[--color-border] z-40 pb-safe">
      <div className="flex items-center justify-around h-16">
        {navItems.map((item) => {
          const active = isActive(item.path);
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center justify-center flex-1 h-full transition-all touch-manipulation
                ${
                  active
                    ? "text-[--color-accent-primary]"
                    : "text-[--color-text-muted] active:text-[--color-text-primary] active:scale-95"
                }`}
            >
              <span className="mb-1">{item.icon}</span>
              <span
                className={`text-[10px] font-medium ${active ? "text-[--color-accent-primary]" : ""}`}
              >
                {item.label}
              </span>
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-[--color-accent-primary] rounded-full" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * Floating action button for mobile.
 */
interface FABProps {
  onClick: () => void;
  icon?: React.ReactNode;
  label?: string;
}

export function FloatingActionButton({ onClick, icon, label }: FABProps) {
  return (
    <button
      onClick={onClick}
      className="fixed right-4 bottom-20 md:bottom-4 w-14 h-14 bg-[--color-accent-primary] text-[--color-bg-main] rounded-full 
                 shadow-lg shadow-[--color-accent-primary]/30 flex items-center justify-center
                 hover:opacity-90 active:scale-95 transition-all z-50
                 md:hidden touch-manipulation"
      aria-label={label || "Create new"}
    >
      {icon || (
        <svg
          className="w-7 h-7"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2.5}
            d="M12 4v16m8-8H4"
          />
        </svg>
      )}
    </button>
  );
}

export default MobileNav;
