/**
 * Mobile bottom navigation bar.
 */

import { useLocation, useNavigate } from "react-router-dom";
import { useIsAdmin } from "../stores/authStore";

interface NavItem {
  path: string;
  label: string;
  icon: string;
  activeIcon: string;
}

export function MobileNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  
  const navItems: NavItem[] = [
    { path: "/", label: "Home", icon: "🏠", activeIcon: "🏠" },
    { path: "/tasks", label: "Tasks", icon: "📋", activeIcon: "📋" },
    { path: "/agents", label: "Agents", icon: "🤖", activeIcon: "🤖" },
    ...(isAdmin ? [{ path: "/admin", label: "Admin", icon: "⚙️", activeIcon: "⚙️" }] : []),
    { path: "/settings", label: "Settings", icon: "👤", activeIcon: "👤" },
  ];
  
  const isActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname.startsWith(path);
  };
  
  return (
    <nav className="fixed bottom-0 left-0 right-0 md:hidden bg-[--color-bg-card] border-t border-[--color-border] z-40 safe-area-bottom">
      <div className="flex items-center justify-around h-16">
        {navItems.map((item) => {
          const active = isActive(item.path);
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center justify-center flex-1 h-full transition-colors
                ${active 
                  ? "text-blue-600" 
                  : "text-[--color-text-muted] active:text-[--color-text-primary]"
                }`}
            >
              <span className="text-xl mb-0.5">
                {active ? item.activeIcon : item.icon}
              </span>
              <span className="text-[10px] font-medium">
                {item.label}
              </span>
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
  icon?: string;
  label?: string;
}

export function FloatingActionButton({ onClick, icon = "+", label }: FABProps) {
  return (
    <button
      onClick={onClick}
      className="fixed right-4 bottom-20 md:bottom-4 w-14 h-14 bg-blue-600 text-white rounded-full 
                 shadow-lg flex items-center justify-center text-2xl
                 hover:bg-blue-700 active:scale-95 transition-all z-50
                 md:hidden"
      aria-label={label || "Create new"}
    >
      {icon}
    </button>
  );
}

export default MobileNav;
