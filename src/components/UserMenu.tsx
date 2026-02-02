/**
 * User dropdown menu — Premium design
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
        className={`flex items-center gap-2.5 px-2 py-1.5 rounded-xl transition-all ${
          isOpen 
            ? "bg-[--color-bg-hover]" 
            : "hover:bg-[--color-bg-hover]"
        }`}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        {/* Avatar */}
        <div 
          className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold text-white shadow-md"
          style={{ 
            background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
            boxShadow: '0 4px 12px rgba(99, 102, 241, 0.3)'
          }}
        >
          {initials}
        </div>
        
        {/* Name */}
        <span className="text-sm font-semibold text-[--color-text-primary] hidden sm:block">
          {user.name || user.email.split("@")[0]}
        </span>
        
        {/* Dropdown Arrow */}
        <svg 
          className={`w-4 h-4 text-[--color-text-muted] transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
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
          className="absolute right-0 mt-2 w-64 rounded-xl border border-[--color-border] shadow-xl z-50 animate-scale-in overflow-hidden"
          style={{
            background: 'var(--color-bg-card)',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)'
          }}
          role="menu"
        >
          {/* User Info */}
          <div className="px-4 py-4 border-b border-[--color-border] bg-[--gradient-subtle]">
            <div className="flex items-center gap-3">
              <div 
                className="w-10 h-10 rounded-xl flex items-center justify-center text-base font-bold text-white"
                style={{ 
                  background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)'
                }}
              >
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-[--color-text-primary] truncate">
                  {user.name || "User"}
                </p>
                <p className="text-xs text-[--color-text-muted] truncate">
                  {user.email}
                </p>
              </div>
            </div>
            <span className={`inline-block mt-3 px-2.5 py-1 text-[10px] font-bold rounded-lg uppercase tracking-wider ${
              user.role === 'admin' 
                ? 'bg-[--color-tag-purple-bg] text-[--color-tag-purple-text]' 
                : 'bg-[--color-tag-blue-bg] text-[--color-tag-blue-text]'
            }`}>
              {user.role}
            </span>
          </div>
          
          {/* Menu Items */}
          <div className="py-1">
            <MenuItem
              icon={
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              }
              label="Settings"
              onClick={() => handleNavigate("/settings")}
            />
            
            {isAdmin && (
              <MenuItem
                icon={
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                }
                label="Admin Dashboard"
                onClick={() => handleNavigate("/admin")}
              />
            )}
          </div>
          
          {/* Logout */}
          <div className="border-t border-[--color-border] py-1">
            <MenuItem
              icon={
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              }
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
  const baseClasses = "w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors font-medium";
  const variantClasses = variant === "danger" 
    ? "text-[--color-accent-danger] hover:bg-[--color-tag-red-bg]" 
    : "text-[--color-text-secondary] hover:text-[--color-text-primary] hover:bg-[--color-bg-hover]";
  
  return (
    <button
      onClick={onClick}
      role="menuitem"
      className={`${baseClasses} ${variantClasses}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export default UserMenu;
