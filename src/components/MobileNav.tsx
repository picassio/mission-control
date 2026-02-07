/**
 * Mobile bottom navigation bar.
 * Uses TimeFlow-inspired design system
 */

import { useLocation, useNavigate } from "react-router-dom";
import { useIsAdmin } from "../stores/authStore";
import { Home, FileText, Settings, User, MessageSquare } from "lucide-react";
import { cn } from "../lib/utils";

interface NavItem {
  path: string;
  label: string;
  icon: typeof Home;
}

export function MobileNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();

  const navItems: NavItem[] = [
    { path: "/", label: "Home", icon: Home },
    { path: "/documents", label: "Docs", icon: FileText },
    { path: "/agent-chat", label: "Chat", icon: MessageSquare },
    ...(isAdmin ? [{ path: "/admin", label: "Admin", icon: Settings }] : []),
    { path: "/settings", label: "Settings", icon: User },
  ];

  const isActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname.startsWith(path);
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 md:hidden bg-base-900/95 backdrop-blur-lg border-t border-base-800 z-40 pb-safe">
      <div className="flex items-center justify-around h-16">
        {navItems.map((item) => {
          const active = isActive(item.path);
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={cn(
                "relative flex flex-col items-center justify-center flex-1 h-full transition-all touch-manipulation",
                active
                  ? "text-accent-500"
                  : "text-base-500 active:text-base-100 active:scale-95"
              )}
            >
              <Icon className={cn("w-6 h-6 mb-1", active && "stroke-[2.5]")} />
              <span className={cn(
                "text-[10px] font-medium",
                active && "text-accent-500"
              )}>
                {item.label}
              </span>
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-accent-500 rounded-full" />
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
      className="fixed right-4 bottom-20 md:bottom-4 w-14 h-14 bg-accent-500 text-base-950 rounded-full 
                 shadow-lg shadow-accent-500/30 flex items-center justify-center
                 hover:bg-accent-600 active:scale-95 transition-all z-50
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
