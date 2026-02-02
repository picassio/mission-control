/**
 * User dropdown menu for the header.
 */

import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, useIsAdmin } from "../stores/authStore";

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
        className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-[--color-bg-main] transition-colors"
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        {/* Avatar */}
        <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-medium">
          {initials}
        </div>
        
        {/* Name */}
        <span className="text-sm text-[--color-text-primary] hidden sm:block">
          {user.name || user.email.split("@")[0]}
        </span>
        
        {/* Dropdown Arrow */}
        <svg 
          className={`w-4 h-4 text-[--color-text-muted] transition-transform ${isOpen ? "rotate-180" : ""}`}
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      
      {/* Dropdown Menu */}
      {isOpen && (
        <div 
          className="absolute right-0 mt-2 w-56 bg-[--color-bg-card] rounded-lg border border-[--color-border] shadow-lg py-1 z-50"
          role="menu"
        >
          {/* User Info */}
          <div className="px-4 py-3 border-b border-[--color-border]">
            <p className="text-sm font-medium text-[--color-text-primary] truncate">
              {user.name || "User"}
            </p>
            <p className="text-xs text-[--color-text-muted] truncate">
              {user.email}
            </p>
            <span className="inline-block mt-1 px-2 py-0.5 text-xs rounded-full bg-[--color-bg-main] text-[--color-text-secondary] capitalize">
              {user.role}
            </span>
          </div>
          
          {/* Menu Items */}
          <div className="py-1">
            <MenuItem
              icon="⚙️"
              label="Settings"
              onClick={() => handleNavigate("/settings")}
            />
            
            {isAdmin && (
              <MenuItem
                icon="🛠️"
                label="Admin Dashboard"
                onClick={() => handleNavigate("/admin")}
              />
            )}
          </div>
          
          {/* Logout */}
          <div className="border-t border-[--color-border] py-1">
            <MenuItem
              icon="🚪"
              label="Sign Out"
              onClick={() => {
                logout();
                setIsOpen(false);
              }}
              className="text-red-600 hover:bg-red-50"
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface MenuItemProps {
  icon: string;
  label: string;
  onClick: () => void;
  className?: string;
}

function MenuItem({ icon, label, onClick, className = "" }: MenuItemProps) {
  return (
    <button
      onClick={onClick}
      role="menuitem"
      className={`w-full px-4 py-2 text-left text-sm hover:bg-[--color-bg-main] 
                 flex items-center gap-2 transition-colors ${className}`}
    >
      <span>{icon}</span>
      <span>{label}</span>
    </button>
  );
}

export default UserMenu;
