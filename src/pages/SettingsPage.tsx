/**
 * User settings page with profile, security, and preferences.
 * 
 * Redesigned with TimeFlow-inspired patterns:
 * - Tabbed navigation with icons
 * - Card sections with divide-y rows
 * - Consistent spacing and typography
 */

import { useState, FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, User, Shield, Settings, Moon, Sun, Monitor, LogOut, Key } from "lucide-react";
import { useAuth } from "../hooks";
import { authApi } from "../lib/api";
import { cn } from "../lib/utils";
import { Toggle } from "../components/Toggle";
import { Spinner } from "../components/LoadingStates";

type TabId = "profile" | "security" | "preferences";

interface Tab {
  id: TabId;
  label: string;
  icon: ReactNode;
}

const TABS: Tab[] = [
  { id: "profile", label: "Profile", icon: <User className="w-4 h-4" /> },
  { id: "security", label: "Security", icon: <Shield className="w-4 h-4" /> },
  { id: "preferences", label: "Preferences", icon: <Settings className="w-4 h-4" /> },
];

export function SettingsPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabId>("profile");

  return (
    <div className="min-h-screen bg-bg-main">
      {/* Header */}
      <header className="h-16 bg-bg-card border-b border-border flex items-center px-6">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 text-text-secondary hover:text-text-primary transition-colors mr-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <h1 className="text-xl font-semibold text-text-primary">Settings</h1>
      </header>

      <div className="max-w-4xl mx-auto p-4 sm:p-6">
        {/* Tab Navigation */}
        <SettingsTabs activeTab={activeTab} onTabChange={setActiveTab} />

        {/* Tab Content */}
        <div className="mt-6">
          {activeTab === "profile" && <ProfileTab />}
          {activeTab === "security" && <SecurityTab />}
          {activeTab === "preferences" && <PreferencesTab />}
        </div>
      </div>
    </div>
  );
}

// ============================================
// Settings Tabs
// ============================================

interface SettingsTabsProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
}

function SettingsTabs({ activeTab, onTabChange }: SettingsTabsProps) {
  return (
    <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
      <div className="flex border-b border-border min-w-max">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              "flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
              activeTab === tab.id
                ? "border-accent-500 text-accent-500"
                : "border-transparent text-text-secondary hover:text-text-primary"
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ============================================
// Settings Section Component
// ============================================

interface SettingsSectionProps {
  title: string;
  description?: string;
  children: ReactNode;
}

function SettingsSection({ title, description, children }: SettingsSectionProps) {
  return (
    <section className="bg-bg-card rounded-xl border border-border overflow-hidden">
      <div className="px-6 py-4 border-b border-border">
        <h2 className="text-base font-semibold text-text-primary">{title}</h2>
        {description && (
          <p className="text-sm text-text-muted mt-0.5">{description}</p>
        )}
      </div>
      <div className="divide-y divide-border">
        {children}
      </div>
    </section>
  );
}

// ============================================
// Settings Row Component
// ============================================

interface SettingsRowProps {
  label: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

function SettingsRow({ label, description, children, className }: SettingsRowProps) {
  return (
    <div className={cn("px-6 py-4 flex items-center justify-between gap-4", className)}>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-text-primary">{label}</div>
        {description && (
          <div className="text-sm text-text-muted mt-0.5">{description}</div>
        )}
      </div>
      <div className="flex-shrink-0">
        {children}
      </div>
    </div>
  );
}

// ============================================
// Profile Tab
// ============================================

function ProfileTab() {
  const { user, updateProfile } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setMessage(null);

    try {
      await updateProfile({ name });
      setMessage({ type: "success", text: "Profile updated successfully" });
    } catch {
      setMessage({ type: "error", text: "Failed to update profile" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <SettingsSection title="Profile Information" description="Your account details">
        <SettingsRow label="Email" description="Email cannot be changed">
          <span className="text-sm text-text-muted font-mono">{user?.email || "—"}</span>
        </SettingsRow>
        
        <SettingsRow label="Role">
          <RoleBadge role={user?.role || "member"} />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title="Edit Profile">
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <Message message={message} />

          <Field label="Display Name">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="input w-full max-w-sm"
            />
          </Field>

          <div className="pt-2">
            <button type="submit" disabled={isSubmitting} className="btn btn-primary">
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <Spinner size="sm" /> Saving...
                </span>
              ) : (
                "Save Changes"
              )}
            </button>
          </div>
        </form>
      </SettingsSection>
    </div>
  );
}

// ============================================
// Security Tab
// ============================================

function SecurityTab() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (newPassword !== confirmPassword) {
      setMessage({ type: "error", text: "Passwords do not match" });
      return;
    }
    if (newPassword.length < 8) {
      setMessage({
        type: "error",
        text: "Password must be at least 8 characters",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await authApi.changePassword(newPassword);
      if (error) {
        setMessage({ type: "error", text: error.message });
      } else {
        setMessage({ type: "success", text: "Password changed successfully" });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setMessage({ type: "error", text: "Failed to change password" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  return (
    <div className="space-y-6">
      <SettingsSection title="Change Password" description="Update your password regularly for security">
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <Message message={message} />

          <Field label="Current Password" icon={<Key className="w-4 h-4" />}>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="input w-full max-w-sm"
            />
          </Field>

          <Field label="New Password" hint="Minimum 8 characters" icon={<Key className="w-4 h-4" />}>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              className="input w-full max-w-sm"
            />
          </Field>

          <Field label="Confirm New Password" icon={<Key className="w-4 h-4" />}>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="input w-full max-w-sm"
            />
          </Field>

          <div className="pt-2">
            <button type="submit" disabled={isSubmitting} className="btn btn-primary">
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <Spinner size="sm" /> Updating...
                </span>
              ) : (
                "Update Password"
              )}
            </button>
          </div>
        </form>
      </SettingsSection>

      <SettingsSection title="Session">
        <SettingsRow 
          label="Sign Out" 
          description="Sign out of your account on this device"
        >
          <button
            onClick={handleSignOut}
            className="btn btn-danger text-sm"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </SettingsRow>
      </SettingsSection>
    </div>
  );
}

// ============================================
// Preferences Tab
// ============================================

function PreferencesTab() {
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [desktopNotifications, setDesktopNotifications] = useState(false);

  return (
    <div className="space-y-6">
      <SettingsSection title="Appearance" description="Customize how Mission Control looks">
        <SettingsRow label="Theme" description="Choose your preferred theme">
          <ThemeSelector />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title="Notifications">
        <SettingsRow 
          label="Email Notifications" 
          description="Receive task updates via email"
        >
          <Toggle
            checked={emailNotifications}
            onChange={setEmailNotifications}
          />
        </SettingsRow>
        
        <SettingsRow 
          label="Desktop Notifications" 
          description="Show browser notifications for updates"
        >
          <Toggle
            checked={desktopNotifications}
            onChange={setDesktopNotifications}
          />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title="Data & Privacy">
        <SettingsRow 
          label="Export Data" 
          description="Download a copy of your data"
        >
          <button className="btn btn-secondary text-sm">
            Export
          </button>
        </SettingsRow>
      </SettingsSection>
    </div>
  );
}

// ============================================
// Theme Selector (inline)
// ============================================

function ThemeSelector() {
  const [theme, setTheme] = useState<"light" | "dark" | "system">(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("theme") as "light" | "dark" | "system") || "dark";
    }
    return "dark";
  });

  const handleThemeChange = (newTheme: "light" | "dark" | "system") => {
    setTheme(newTheme);
    localStorage.setItem("theme", newTheme);
    
    if (newTheme === "system") {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.classList.toggle("dark", prefersDark);
    } else {
      document.documentElement.classList.toggle("dark", newTheme === "dark");
    }
  };

  return (
    <div className="flex bg-bg-muted rounded-lg p-1">
      <button
        onClick={() => handleThemeChange("light")}
        className={cn(
          "p-2 rounded-md transition-colors",
          theme === "light" ? "bg-bg-card shadow-sm" : "hover:bg-bg-hover"
        )}
        title="Light theme"
      >
        <Sun className={cn("w-4 h-4", theme === "light" ? "text-text-primary" : "text-text-muted")} />
      </button>
      <button
        onClick={() => handleThemeChange("dark")}
        className={cn(
          "p-2 rounded-md transition-colors",
          theme === "dark" ? "bg-bg-card shadow-sm" : "hover:bg-bg-hover"
        )}
        title="Dark theme"
      >
        <Moon className={cn("w-4 h-4", theme === "dark" ? "text-text-primary" : "text-text-muted")} />
      </button>
      <button
        onClick={() => handleThemeChange("system")}
        className={cn(
          "p-2 rounded-md transition-colors",
          theme === "system" ? "bg-bg-card shadow-sm" : "hover:bg-bg-hover"
        )}
        title="System theme"
      >
        <Monitor className={cn("w-4 h-4", theme === "system" ? "text-text-primary" : "text-text-muted")} />
      </button>
    </div>
  );
}

// ============================================
// Utility Components
// ============================================

interface FieldProps {
  label: string;
  hint?: string;
  icon?: ReactNode;
  children: ReactNode;
}

function Field({ label, hint, icon, children }: FieldProps) {
  return (
    <div>
      <label className="flex items-center gap-2 text-sm font-medium text-text-secondary mb-1.5">
        {icon}
        {label}
        {hint && <span className="text-text-muted font-normal">({hint})</span>}
      </label>
      {children}
    </div>
  );
}

interface MessageProps {
  message: { type: "success" | "error"; text: string } | null;
}

function Message({ message }: MessageProps) {
  if (!message) return null;

  return (
    <div
      className={cn(
        "px-4 py-3 rounded-lg text-sm",
        message.type === "success"
          ? "toast toast-success"
          : "toast toast-error"
      )}
    >
      {message.text}
    </div>
  );
}

interface RoleBadgeProps {
  role: string;
}

function RoleBadge({ role }: RoleBadgeProps) {
  const config: Record<string, { label: string; className: string }> = {
    admin: { label: "Admin", className: "badge badge-lead" },
    member: { label: "Member", className: "badge badge-spc" },
    viewer: { label: "Viewer", className: "badge badge-int" },
  };

  const { label, className } = config[role] || { label: role, className: "badge" };

  return <span className={className}>{label}</span>;
}

export default SettingsPage;
