import { useState, useEffect } from "react";
import { supabase } from "./supabase";

// Hook to get a single config value
export function useConfig<T = unknown>(key: string): T | undefined {
  const [value, setValue] = useState<T | undefined>(undefined);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const { data } = await supabase
          .from("config")
          .select("value")
          .eq("key", key)
          .single();
        if (data) setValue((data as { value: T }).value);
      } catch {
        // Config key not found or error - use default (undefined)
      }
    };
    fetchConfig();
  }, [key]);

  return value;
}

// Hook to get multiple config values
export function useConfigs(
  keys: string[],
): Record<string, unknown> | undefined {
  const [values, setValues] = useState<Record<string, unknown> | undefined>(
    undefined,
  );

  useEffect(() => {
    const fetchConfigs = async () => {
      try {
        const { data } = await supabase
          .from("config")
          .select("key, value")
          .in("key", keys);
        if (data) {
          const result: Record<string, unknown> = {};
          (data as { key: string; value: unknown }[]).forEach((item) => {
            result[item.key] = item.value;
          });
          setValues(result);
        }
      } catch {
        // Config query failed - use defaults
        setValues({});
      }
    };
    fetchConfigs();
  }, [keys]);

  return values;
}

// Hook to get all config values
export function useAllConfig(): Record<string, unknown> | undefined {
  const [values, setValues] = useState<Record<string, unknown> | undefined>(
    undefined,
  );

  useEffect(() => {
    const fetchAllConfigs = async () => {
      try {
        const { data } = await supabase.from("config").select("key, value");
        if (data) {
          const result: Record<string, unknown> = {};
          (data as { key: string; value: unknown }[]).forEach((item) => {
            result[item.key] = item.value;
          });
          setValues(result);
        }
      } catch {
        // Config query failed - use defaults
        setValues({});
      }
    };
    fetchAllConfigs();
  }, []);

  return values;
}

// Config keys as constants to avoid typos
export const CONFIG_KEYS = {
  // Heartbeat
  HEARTBEAT_INTERVAL: "heartbeat.intervalMinutes",
  HEARTBEAT_STAGGER: "heartbeat.staggerMinutes",
  HEARTBEAT_TIMEOUT: "heartbeat.timeoutMinutes",

  // Standup
  STANDUP_HOUR: "standup.cronHour",
  STANDUP_MINUTE: "standup.cronMinute",
  STANDUP_TIMEZONE: "standup.timezone",

  // Notification
  NOTIFICATION_POLL_INTERVAL: "notification.pollIntervalMs",
  NOTIFICATION_RETRY_ATTEMPTS: "notification.retryAttempts",

  // UI
  UI_ACTIVITY_FEED_LIMIT: "ui.activityFeedLimit",
  UI_TASK_CARD_TAG_LIMIT: "ui.taskCardTagLimit",

  // Task
  TASK_STATUSES: "task.statuses",
  TASK_PRIORITIES: "task.priorities",

  // Agent
  AGENT_LEVELS: "agent.levels",
} as const;

// Type-safe config getters
export function getHeartbeatTimeoutMs(config: Record<string, unknown>): number {
  const minutes = (config[CONFIG_KEYS.HEARTBEAT_TIMEOUT] as number) || 20;
  const MS_PER_MINUTE = 60000;
  return minutes * MS_PER_MINUTE;
}

export function getActivityFeedLimit(config: Record<string, unknown>): number {
  return (config[CONFIG_KEYS.UI_ACTIVITY_FEED_LIMIT] as number) || 30;
}

export function getTaskStatuses(config: Record<string, unknown>): string[] {
  return (
    (config[CONFIG_KEYS.TASK_STATUSES] as string[]) || [
      "inbox",
      "assigned",
      "in_progress",
      "review",
      "done",
      "blocked",
    ]
  );
}

export function getTaskPriorities(config: Record<string, unknown>): string[] {
  return (
    (config[CONFIG_KEYS.TASK_PRIORITIES] as string[]) || [
      "low",
      "medium",
      "high",
      "urgent",
    ]
  );
}
