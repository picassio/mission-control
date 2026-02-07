/**
 * Admin Config Page - TimeFlow-inspired settings page
 *
 * Features:
 * - Grouped settings sections
 * - Toggle switches
 * - Input fields with descriptions
 * - Save button with loading state
 */

import { useState, useEffect, useCallback } from "react";
import {
  Settings,
  Save,
  RefreshCw,
  Clock,
  Shield,
  Bell,
  Archive,
  Check,
  Trash2,
  Bot,
  AlertTriangle,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { AdminLayout } from "./AdminLayout";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../components/Toast";

const SUCCESS_DISPLAY_MS = 3000;

interface ConfigItem {
  key: string;
  value: string;
  description: string | null;
}

export function AdminConfig() {
  const [configs, setConfigs] = useState<ConfigItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [clearingSession, setClearingSession] = useState(false);
  const toast = useToast();

  // Form state
  const [taskArchiveDays, setTaskArchiveDays] = useState("3");
  const [enableNotifications, setEnableNotifications] = useState(true);
  const [heartbeatTimeout, setHeartbeatTimeout] = useState("20");

  // Load configs
  const loadConfigs = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("config")
        .select("*")
        .order("key");

      if (error) throw error;

      const configData = (data || []) as ConfigItem[];
      setConfigs(configData);

      // Initialize form state from loaded configs
      const archiveDays = configData.find((c) => c.key === "task_archive_days");
      if (archiveDays) setTaskArchiveDays(archiveDays.value);

      const notifications = configData.find(
        (c) => c.key === "enable_notifications",
      );
      if (notifications) setEnableNotifications(notifications.value === "true");

      const timeout = configData.find(
        (c) => c.key === "heartbeat_timeout_minutes",
      );
      if (timeout) setHeartbeatTimeout(timeout.value);
    } catch (error) {
      console.error("Failed to load configs:", error);
      toast.error("Failed to load settings");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  // Clear save success after 3 seconds
  useEffect(() => {
    if (saveSuccess) {
      const timer = setTimeout(() => setSaveSuccess(false), SUCCESS_DISPLAY_MS);
      return () => clearTimeout(timer);
    }
  }, [saveSuccess]);

  const handleSave = async () => {
    setSaving(true);
    try {
      // Upsert configs
      const updates = [
        {
          key: "task_archive_days",
          value: taskArchiveDays,
          description: "Days until completed tasks are auto-archived",
        },
        {
          key: "enable_notifications",
          value: String(enableNotifications),
          description: "Enable system notifications",
        },
        {
          key: "heartbeat_timeout_minutes",
          value: heartbeatTimeout,
          description: "Minutes until agent is marked offline",
        },
      ];

      for (const config of updates) {
        // Config table not in generated types — cast needed
        const { error } = await (
          supabase.from("config") as unknown as { upsert: (data: Record<string, unknown>, opts: { onConflict: string }) => Promise<{ error: Error | null }> }
        ).upsert(config, { onConflict: "key" });

        if (error) throw error;
      }

      setHasChanges(false);
      setSaveSuccess(true);
      toast.success("Settings saved");
    } catch (error) {
      console.error("Failed to save configs:", error);
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleChange = () => {
    setHasChanges(true);
    setSaveSuccess(false);
  };

  const handleClearSessions = async () => {
    if (
      !confirm(
        "Clear all agent sessions? This will reset their conversation context and may help fix agents responding to wrong tasks.",
      )
    ) {
      return;
    }

    setClearingSession(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_AGENT_API_URL || "http://localhost:3002"}/api/agents/clear-sessions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
          },
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to clear sessions");
      }

      toast.success(result.message || "Sessions cleared successfully");
    } catch (error) {
      console.error("Failed to clear sessions:", error);
      toast.error(`Failed to clear sessions: ${(error as Error).message}`);
    } finally {
      setClearingSession(false);
    }
  };

  return (
    <AdminLayout
      title="Configuration"
      description="Manage system settings and preferences"
      icon={<Settings className="w-6 h-6 text-accent-500" />}
      actions={
        <div className="flex items-center gap-3">
          <button
            onClick={loadConfigs}
            disabled={loading || saving}
            className="flex items-center gap-2 px-3 py-2 bg-base-800 hover:bg-base-700 border border-base-700 rounded-lg text-sm text-base-300 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            onClick={handleSave}
            disabled={loading || saving || !hasChanges}
            className="flex items-center gap-2 px-4 py-2 bg-accent-500 hover:bg-accent-600 text-base-950 font-medium rounded-lg text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className={cn("w-4 h-4", saving && "animate-pulse")} />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Save Success Banner */}
        {saveSuccess && (
          <div className="flex items-center gap-3 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
            <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0">
              <Check className="w-3 h-3 text-white" />
            </div>
            <p className="text-sm font-medium text-emerald-400">
              Settings saved successfully
            </p>
          </div>
        )}

        {loading ? (
          <ConfigSkeleton />
        ) : (
          <>
            {/* Task Settings */}
            <div className="bg-base-900 rounded-xl border border-base-800 p-6">
              <div className="flex items-center gap-2 mb-6">
                <Archive className="w-5 h-5 text-accent-500" />
                <h2 className="text-lg font-semibold text-base-100">
                  Task Settings
                </h2>
              </div>

              <div className="space-y-6">
                <FormField
                  label="Auto-Archive After (days)"
                  description="Number of days after completion before tasks are automatically archived"
                >
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={taskArchiveDays}
                    onChange={(e) => {
                      setTaskArchiveDays(e.target.value);
                      handleChange();
                    }}
                    className="w-full max-w-xs px-3 py-2 bg-base-800 border border-base-700 rounded-lg text-base-100 placeholder-base-500 focus:outline-none focus:ring-2 focus:ring-accent-500/50 focus:border-accent-500"
                  />
                </FormField>
              </div>
            </div>

            {/* Agent Settings */}
            <div className="bg-base-900 rounded-xl border border-base-800 p-6">
              <div className="flex items-center gap-2 mb-6">
                <Clock className="w-5 h-5 text-accent-500" />
                <h2 className="text-lg font-semibold text-base-100">
                  Agent Settings
                </h2>
              </div>

              <div className="space-y-6">
                <FormField
                  label="Heartbeat Timeout (minutes)"
                  description="Minutes of inactivity before an agent is marked as offline"
                >
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={heartbeatTimeout}
                    onChange={(e) => {
                      setHeartbeatTimeout(e.target.value);
                      handleChange();
                    }}
                    className="w-full max-w-xs px-3 py-2 bg-base-800 border border-base-700 rounded-lg text-base-100 placeholder-base-500 focus:outline-none focus:ring-2 focus:ring-accent-500/50 focus:border-accent-500"
                  />
                </FormField>
              </div>
            </div>

            {/* Notification Settings */}
            <div className="bg-base-900 rounded-xl border border-base-800 p-6">
              <div className="flex items-center gap-2 mb-6">
                <Bell className="w-5 h-5 text-accent-500" />
                <h2 className="text-lg font-semibold text-base-100">
                  Notifications
                </h2>
              </div>

              <div className="space-y-4">
                <ToggleField
                  label="Enable System Notifications"
                  description="Send notifications for task updates and agent activity"
                  checked={enableNotifications}
                  onChange={(checked) => {
                    setEnableNotifications(checked);
                    handleChange();
                  }}
                />
              </div>
            </div>

            {/* Agent Maintenance */}
            <div className="bg-base-900 rounded-xl border border-base-800 p-6">
              <div className="flex items-center gap-2 mb-6">
                <Bot className="w-5 h-5 text-accent-500" />
                <h2 className="text-lg font-semibold text-base-100">
                  Agent Maintenance
                </h2>
              </div>

              <div className="space-y-4">
                <div className="p-4 bg-base-800/50 rounded-lg border border-base-700">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Trash2 className="w-4 h-4 text-amber-500" />
                        <p className="text-sm font-medium text-base-200">
                          Clear Agent Sessions
                        </p>
                      </div>
                      <p className="text-xs text-base-500">
                        Reset all agent conversation contexts. Use this if
                        agents are responding to wrong tasks or seem confused
                        about their current work.
                      </p>
                      <div className="flex items-center gap-1.5 mt-2 text-xs text-amber-500/80">
                        <AlertTriangle className="w-3 h-3" />
                        <span>
                          Agents will lose memory of previous conversations
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={handleClearSessions}
                      disabled={clearingSession}
                      className="flex items-center gap-2 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-lg text-sm transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      {clearingSession ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Clearing...
                        </>
                      ) : (
                        <>
                          <Trash2 className="w-4 h-4" />
                          Clear Sessions
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Raw Config Values (for debugging) */}
            {configs.length > 0 && (
              <div className="bg-base-900 rounded-xl border border-base-800 p-6">
                <div className="flex items-center gap-2 mb-6">
                  <Shield className="w-5 h-5 text-accent-500" />
                  <h2 className="text-lg font-semibold text-base-100">
                    All Configuration Values
                  </h2>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-base-800">
                        <th className="text-left py-3 px-4 font-medium text-base-400">
                          Key
                        </th>
                        <th className="text-left py-3 px-4 font-medium text-base-400">
                          Value
                        </th>
                        <th className="text-left py-3 px-4 font-medium text-base-400">
                          Description
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {configs.map((config) => (
                        <tr
                          key={config.key}
                          className="border-b border-base-800/50"
                        >
                          <td className="py-3 px-4 font-mono text-base-200">
                            {config.key}
                          </td>
                          <td className="py-3 px-4 text-base-300">
                            {config.value}
                          </td>
                          <td className="py-3 px-4 text-base-500">
                            {config.description || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}

// ============================================================================
// Sub-components
// ============================================================================

interface FormFieldProps {
  label: string;
  description?: string;
  children: React.ReactNode;
}

function FormField({ label, description, children }: FormFieldProps) {
  return (
    <div>
      <label className="block text-sm font-medium text-base-200 mb-1.5">
        {label}
      </label>
      {description && (
        <p className="text-xs text-base-500 mb-2">{description}</p>
      )}
      {children}
    </div>
  );
}

interface ToggleFieldProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleField({
  label,
  description,
  checked,
  onChange,
}: ToggleFieldProps) {
  return (
    <div className="flex items-center justify-between p-4 bg-base-800/50 rounded-lg border border-base-700">
      <div>
        <p className="text-sm font-medium text-base-200">{label}</p>
        {description && (
          <p className="text-xs text-base-500 mt-0.5">{description}</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-accent-500/50",
          checked ? "bg-accent-500" : "bg-base-600",
        )}
      >
        <span
          className={cn(
            "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
            checked ? "translate-x-6" : "translate-x-1",
          )}
        />
      </button>
    </div>
  );
}

function ConfigSkeleton() {
  return (
    <div className="space-y-6">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="bg-base-900 rounded-xl border border-base-800 p-6"
        >
          <div className="h-6 w-48 bg-base-800 rounded animate-pulse mb-6" />
          <div className="space-y-4">
            <div className="h-4 w-32 bg-base-800 rounded animate-pulse" />
            <div className="h-10 w-64 bg-base-800 rounded animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default AdminConfig;
