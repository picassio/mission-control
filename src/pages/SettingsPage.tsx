/**
 * User settings page with profile, security, and preferences.
 */

import { useState, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks";
import { authApi } from "../lib/api";
import { useThemeStore } from "../stores/themeStore";
import { Spinner } from "../components/LoadingStates";

export function SettingsPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"profile" | "security" | "preferences">("profile");
  
  const tabs = [
    { id: "profile" as const, label: "Profile", icon: "👤" },
    { id: "security" as const, label: "Security", icon: "🔒" },
    { id: "preferences" as const, label: "Preferences", icon: "⚙️" },
  ];
  
  return (
    <div className="min-h-screen bg-[--color-bg-main]">
      {/* Header */}
      <header className="h-16 bg-[--color-bg-card] border-b border-[--color-border] flex items-center px-6">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 text-[--color-text-secondary] hover:text-[--color-text-primary] mr-6"
        >
          <span>←</span>
          <span>Back</span>
        </button>
        <h1 className="text-xl font-semibold">Settings</h1>
      </header>
      
      <div className="max-w-4xl mx-auto p-6">
        {/* Tab Navigation */}
        <div className="flex gap-2 mb-6 border-b border-[--color-border]">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2
                ${activeTab === tab.id
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-[--color-text-secondary] hover:text-[--color-text-primary]"
                }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
        
        {/* Tab Content */}
        <div className="bg-[--color-bg-card] rounded-lg border border-[--color-border]">
          {activeTab === "profile" && <ProfileTab />}
          {activeTab === "security" && <SecurityTab />}
          {activeTab === "preferences" && <PreferencesTab />}
        </div>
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
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  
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
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-lg font-semibold mb-1">Profile Information</h2>
        <p className="text-sm text-[--color-text-muted]">Update your account details</p>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
        <Message message={message} />
        
        <Field label="Email" hint="Email cannot be changed">
          <input type="email" value={user?.email || ""} disabled className="input opacity-60" />
        </Field>
        
        <Field label="Name">
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Your name"
            className="input"
          />
        </Field>
        
        <Field label="Role">
          <div className="flex items-center gap-2">
            <RoleBadge role={user?.role || "member"} />
            <span className="text-sm text-[--color-text-muted]">
              {user?.role === "admin" ? "Full system access" : 
               user?.role === "member" ? "Standard access" : "Read-only access"}
            </span>
          </div>
        </Field>
        
        <button type="submit" disabled={isSubmitting} className="btn-primary">
          {isSubmitting ? <><Spinner size="sm" /> Saving...</> : "Save Changes"}
        </button>
      </form>
    </div>
  );
}

// ============================================
// Security Tab
// ============================================

function SecurityTab() {
  const { signOut } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    
    if (newPassword !== confirmPassword) {
      setMessage({ type: "error", text: "Passwords do not match" });
      return;
    }
    if (newPassword.length < 8) {
      setMessage({ type: "error", text: "Password must be at least 8 characters" });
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
  
  return (
    <div className="divide-y divide-[--color-border]">
      <div className="p-6 space-y-4">
        <div>
          <h3 className="font-semibold mb-1">Change Password</h3>
          <p className="text-sm text-[--color-text-muted]">Update your password regularly for security</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
          <Message message={message} />
          
          <Field label="Current Password">
            <input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required className="input" />
          </Field>
          
          <Field label="New Password" hint="Minimum 8 characters">
            <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required minLength={8} className="input" />
          </Field>
          
          <Field label="Confirm New Password">
            <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required className="input" />
          </Field>
          
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            {isSubmitting ? <><Spinner size="sm" /> Changing...</> : "Change Password"}
          </button>
        </form>
      </div>
      
      <div className="p-6 space-y-4">
        <div>
          <h3 className="font-semibold mb-1">Sign Out</h3>
          <p className="text-sm text-[--color-text-muted]">Sign out of your account on this device</p>
        </div>
        
        <button onClick={signOut} className="btn-danger">
          Sign Out
        </button>
      </div>
    </div>
  );
}

// ============================================
// Preferences Tab
// ============================================

function PreferencesTab() {
  const { user, updatePreferences } = useAuth();
  const { theme, setTheme } = useThemeStore();
  const [isSaving, setIsSaving] = useState(false);
  
  const handleThemeChange = async (newTheme: "light" | "dark" | "system") => {
    setTheme(newTheme);
    if (user) {
      try {
        await updatePreferences({ theme: newTheme });
      } catch (e) {
        console.error("Failed to save theme:", e);
      }
    }
  };
  
  const preferences = user?.preferences || {} as Record<string, unknown>;
  const notifications = ((preferences as Record<string, unknown>).notifications as Record<string, boolean>) || {
    taskAssigned: true,
    taskCompleted: true,
    mentions: true,
    dailyDigest: false,
  };
  
  const handleNotificationChange = async (key: string, value: boolean) => {
    if (!user) return;
    setIsSaving(true);
    try {
      await updatePreferences({
        notifications: { ...notifications, [key]: value }
      });
    } catch (e) {
      console.error("Failed to save notification preference:", e);
    } finally {
      setIsSaving(false);
    }
  };
  
  return (
    <div className="divide-y divide-[--color-border]">
      {/* Theme Section */}
      <div className="p-6 space-y-4">
        <div>
          <h3 className="font-semibold mb-1">Appearance</h3>
          <p className="text-sm text-[--color-text-muted]">Customize how Mission Control looks</p>
        </div>
        
        <div className="flex gap-3">
          {(["light", "dark", "system"] as const).map((t) => (
            <button
              key={t}
              onClick={() => handleThemeChange(t)}
              className={`flex-1 p-4 rounded-lg border-2 transition-colors ${
                theme === t 
                  ? "border-blue-600 bg-blue-50 dark:bg-blue-900/20" 
                  : "border-[--color-border] hover:border-gray-300"
              }`}
            >
              <div className="text-2xl mb-2">{t === "light" ? "☀️" : t === "dark" ? "🌙" : "💻"}</div>
              <div className="text-sm font-medium capitalize">{t}</div>
            </button>
          ))}
        </div>
      </div>
      
      {/* Notifications Section */}
      <div className="p-6 space-y-4">
        <div>
          <h3 className="font-semibold mb-1">Notifications</h3>
          <p className="text-sm text-[--color-text-muted]">Choose what you want to be notified about</p>
        </div>
        
        <div className="space-y-3">
          <NotificationToggle
            label="Task assigned to me"
            description="Get notified when a task is assigned to you"
            checked={notifications.taskAssigned}
            onChange={(v) => handleNotificationChange("taskAssigned", v)}
            disabled={isSaving}
          />
          <NotificationToggle
            label="Task completed"
            description="Get notified when tasks you created are completed"
            checked={notifications.taskCompleted}
            onChange={(v) => handleNotificationChange("taskCompleted", v)}
            disabled={isSaving}
          />
          <NotificationToggle
            label="Mentions"
            description="Get notified when someone mentions you"
            checked={notifications.mentions}
            onChange={(v) => handleNotificationChange("mentions", v)}
            disabled={isSaving}
          />
          <NotificationToggle
            label="Daily digest"
            description="Receive a daily summary of activities"
            checked={notifications.dailyDigest}
            onChange={(v) => handleNotificationChange("dailyDigest", v)}
            disabled={isSaving}
          />
        </div>
      </div>
    </div>
  );
}

function NotificationToggle({ label, description, checked, onChange, disabled }: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className={`flex items-center justify-between p-3 bg-[--color-bg-main] rounded-lg ${disabled ? "opacity-60" : "cursor-pointer"}`}>
      <div>
        <div className="font-medium">{label}</div>
        <div className="text-sm text-[--color-text-muted]">{description}</div>
      </div>
      <button
        type="button"
        onClick={() => !disabled && onChange(!checked)}
        disabled={disabled}
        className={`w-11 h-6 rounded-full transition-colors relative ${checked ? "bg-blue-600" : "bg-gray-300"} ${disabled ? "cursor-not-allowed" : ""}`}
      >
        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${checked ? "translate-x-6" : "translate-x-1"}`} />
      </button>
    </label>
  );
}

// ============================================
// Shared Components
// ============================================

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1">{label}</label>
      {children}
      {hint && <p className="text-xs text-[--color-text-muted] mt-1">{hint}</p>}
    </div>
  );
}

function Message({ message }: { message: { type: "success" | "error"; text: string } | null }) {
  if (!message) return null;
  return (
    <div className={`px-3 py-2 rounded-md text-sm ${
      message.type === "success" ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"
    }`}>
      {message.text}
    </div>
  );
}

function RoleBadge({ role }: { role: string }) {
  const colors: Record<string, string> = {
    admin: "bg-purple-100 text-purple-700",
    member: "bg-blue-100 text-blue-700",
    viewer: "bg-gray-100 text-gray-700",
  };
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${colors[role] || colors.viewer}`}>{role}</span>;
}

export default SettingsPage;
