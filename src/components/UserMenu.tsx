/**
 * User dropdown menu — TimeFlow-inspired design
 */

import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, useIsAdmin } from "../stores/authStore";
import { Settings, Shield, LogOut, ChevronDown } from "lucide-react";
import { cn } from "../lib/utils";

export function UserMenu() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const isAdmin = useIsAdmin();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  
  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  
  // Close menu on escape key
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, []);
  
  if (!user) return null;
  
  const initials = user.name
    ? user.name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
    : user.email[0].toUpperCase();
  
  const handleNavigate = (path: string) => {
    setIsOpen(false);
    navigate(path);
  };
  
  return (
    <div className="relative" ref={menuRef}>
      {/* Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "flex items-center gap-2.5 px-2 py-1.5 rounded-xl transition-all",
          isOpen ? "bg-base-800" : "hover:bg-base-800"
        )}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        {/* Avatar */}
        <div className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold text-base-950 bg-accent-500 shadow-md shadow-accent-500/30">
          {initials}
        </div>
        
        {/* Name */}
        <span className="text-sm font-semibold text-base-100 hidden sm:block">
          {user.name || user.email.split("@")[0]}
        </span>
        
        {/* Dropdown Arrow */}
        <ChevronDown className={cn(
          "w-4 h-4 text-base-500 transition-transform duration-200",
          isOpen && "rotate-180"
        )} />
      </button>
      
      {/* Dropdown Menu */}
      {isOpen && (
        <div 
          className="absolute right-0 mt-2 w-64 rounded-xl border border-base-800 bg-base-900 shadow-xl z-50 animate-scale-in overflow-hidden"
          role="menu"
        >
          {/* User Info */}
          <div className="px-4 py-4 border-b border-base-800 bg-base-800/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-base font-bold text-base-950 bg-accent-500">
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-base-100 truncate">
                  {user.name || "User"}
                </p>
                <p className="text-xs text-base-500 truncate">
                  {user.email}
                </p>
              </div>
            </div>
            <span className={cn(
              "inline-block mt-3 px-2.5 py-1 text-[10px] font-bold rounded-lg uppercase tracking-wider",
              user.role === 'admin' 
                ? 'bg-purple-500/10 text-purple-400' 
                : 'bg-blue-500/10 text-blue-400'
            )}>
              {user.role}
            </span>
          </div>
          
          {/* Menu Items */}
          <div className="py-1">
            <MenuItem
              icon={<Settings className="w-4 h-4" />}
              label="Settings"
              onClick={() => handleNavigate("/settings")}
            />
            
            {isAdmin && (
              <MenuItem
                icon={<Shield className="w-4 h-4" />}
                label="Admin Dashboard"
                onClick={() => handleNavigate("/admin")}
              />
            )}
          </div>
          
          {/* Logout */}
          <div className="border-t border-base-800 py-1">
            <MenuItem
              icon={<LogOut className="w-4 h-4" />}
              label="Sign Out"
              onClick={() => {
                logout();
                setIsOpen(false);
              }}
              variant="danger"
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface MenuItemProps {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  variant?: "default" | "danger";
}

function MenuItem({ icon, label, onClick, variant = "default" }: MenuItemProps) {
  return (
    <button
      onClick={onClick}
      role="menuitem"
      className={cn(
        "w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors font-medium",
        variant === "danger" 
          ? "text-rose-400 hover:bg-rose-500/10" 
          : "text-base-400 hover:text-base-100 hover:bg-base-800"
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export default UserMenu;
