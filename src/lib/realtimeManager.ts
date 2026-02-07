/**
 * Realtime Subscription Manager
 *
 * Centralized Supabase realtime subscriptions with debounced cache invalidation.
 * This prevents the UI flickering caused by rapid updates from multiple agents.
 *
 * Instead of each component subscribing individually, we have ONE subscription
 * per table that batches updates and invalidates the TanStack Query cache.
 */

import { supabase } from "./supabase";
import { queryClient } from "./queryClient";
import { queryKeys } from "./queryKeys";
import type { RealtimeChannel } from "@supabase/supabase-js";

// Active channels
let tasksChannel: RealtimeChannel | null = null;
let activitiesChannel: RealtimeChannel | null = null;
let agentsChannel: RealtimeChannel | null = null;
let messagesChannel: RealtimeChannel | null = null;

// Debounce state
let invalidateTimeout: ReturnType<typeof setTimeout> | null = null;
const pendingInvalidations = new Set<
  "tasks" | "activities" | "agents" | "messages"
>();

// Debounce delay - batch rapid updates within this window
const DEBOUNCE_MS = 500;

// Debug flag - only log in development
const DEBUG_REALTIME = import.meta.env.DEV;

/**
 * Schedule a cache invalidation with debouncing
 * Multiple updates within DEBOUNCE_MS are batched together
 */
function scheduleInvalidation(
  key: "tasks" | "activities" | "agents" | "messages",
) {
  pendingInvalidations.add(key);

  if (invalidateTimeout) {
    clearTimeout(invalidateTimeout);
  }

  invalidateTimeout = setTimeout(() => {
    // Process all pending invalidations
    for (const k of pendingInvalidations) {
      switch (k) {
        case "tasks":
          queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
          break;
        case "activities":
          queryClient.invalidateQueries({ queryKey: queryKeys.activities.all });
          break;
        case "agents":
          queryClient.invalidateQueries({ queryKey: queryKeys.agents.all });
          break;
        case "messages":
          queryClient.invalidateQueries({ queryKey: queryKeys.messages.all });
          break;
      }
    }

    pendingInvalidations.clear();
    invalidateTimeout = null;
  }, DEBOUNCE_MS);
}

/**
 * Initialize all realtime subscriptions
 * Call this once when the app mounts
 */
export function initRealtimeSubscriptions() {
  // Cleanup any existing subscriptions first
  cleanupRealtimeSubscriptions();

  // Subscribe to tasks table
  tasksChannel = supabase
    .channel("mc-tasks-global")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "tasks" },
      (payload) => {
        if (DEBUG_REALTIME)
          console.warn("[Realtime] Task change:", payload.eventType);
        scheduleInvalidation("tasks");
      },
    )
    .subscribe((status) => {
      if (DEBUG_REALTIME) console.warn("[Realtime] Tasks channel:", status);
    });

  // Subscribe to activities table (INSERT only - activities are append-only)
  activitiesChannel = supabase
    .channel("mc-activities-global")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "activities" },
      (payload) => {
        if (DEBUG_REALTIME)
          console.warn("[Realtime] New activity:", payload.new);
        scheduleInvalidation("activities");
      },
    )
    .subscribe((status) => {
      if (DEBUG_REALTIME) console.warn("[Realtime] Activities channel:", status);
    });

  // Subscribe to agents table
  agentsChannel = supabase
    .channel("mc-agents-global")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "agents" },
      (payload) => {
        if (DEBUG_REALTIME)
          console.warn("[Realtime] Agent change:", payload.eventType);
        scheduleInvalidation("agents");
      },
    )
    .subscribe((status) => {
      if (DEBUG_REALTIME) console.warn("[Realtime] Agents channel:", status);
    });

  // Subscribe to messages table (task comments)
  messagesChannel = supabase
    .channel("mc-messages-global")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "messages" },
      (payload) => {
        if (DEBUG_REALTIME)
          console.warn("[Realtime] Message change:", payload.eventType);
        scheduleInvalidation("messages");
      },
    )
    .subscribe((status) => {
      if (DEBUG_REALTIME) console.warn("[Realtime] Messages channel:", status);
    });

  console.warn("[Realtime] Subscriptions initialized");
}

/**
 * Cleanup all realtime subscriptions
 * Call this when the app unmounts
 */
export function cleanupRealtimeSubscriptions() {
  if (invalidateTimeout) {
    clearTimeout(invalidateTimeout);
    invalidateTimeout = null;
  }
  pendingInvalidations.clear();

  if (tasksChannel) {
    tasksChannel.unsubscribe();
    tasksChannel = null;
  }
  if (activitiesChannel) {
    activitiesChannel.unsubscribe();
    activitiesChannel = null;
  }
  if (agentsChannel) {
    agentsChannel.unsubscribe();
    agentsChannel = null;
  }
  if (messagesChannel) {
    messagesChannel.unsubscribe();
    messagesChannel = null;
  }

  console.warn("[Realtime] Subscriptions cleaned up");
}

// ── Visibility Change Handler ──────────────────────────────

let visibilityHandler: (() => void) | null = null;
let lastVisibleTime = Date.now();

/**
 * Start listening for page visibility changes.
 * When user returns to the app after being away (e.g., switching apps on mobile),
 * refresh the auth session and invalidate stale data.
 */
export function startVisibilityHandler() {
  stopVisibilityHandler();

  visibilityHandler = () => {
    if (document.visibilityState === "visible") {
      const awayMs = Date.now() - lastVisibleTime;
      const awaySeconds = Math.round(awayMs / 1000);

      // If away for more than 30 seconds, refresh everything
      const STALE_THRESHOLD_MS = 30 * 1000;
      if (awayMs > STALE_THRESHOLD_MS) {
        if (DEBUG_REALTIME) console.warn(`[Realtime] Back after ${awaySeconds}s — refreshing`);

        // 1. Refresh auth token
        supabase.auth.refreshSession().catch(() => {
          // If refresh fails, the auth state listener will handle redirect to login
        });

        // 2. Reconnect realtime channels
        initRealtimeSubscriptions();

        // 3. Invalidate all queries so fresh data loads
        queryClient.invalidateQueries();
      }

      lastVisibleTime = Date.now();
    } else {
      lastVisibleTime = Date.now();
    }
  };

  document.addEventListener("visibilitychange", visibilityHandler);
  if (DEBUG_REALTIME) console.warn("[Realtime] Visibility handler started");
}

export function stopVisibilityHandler() {
  if (visibilityHandler) {
    document.removeEventListener("visibilitychange", visibilityHandler);
    visibilityHandler = null;
  }
}

// ── Force Invalidation ────────────────────────────────────

/**
 * Force immediate invalidation (skip debounce)
 * Use after mutations that need immediate UI update
 */
export function forceInvalidate(
  key: "tasks" | "activities" | "agents" | "messages",
) {
  switch (key) {
    case "tasks":
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
      break;
    case "activities":
      queryClient.invalidateQueries({ queryKey: queryKeys.activities.all });
      break;
    case "agents":
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.all });
      break;
    case "messages":
      queryClient.invalidateQueries({ queryKey: queryKeys.messages.all });
      break;
  }
}
