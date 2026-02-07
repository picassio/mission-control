#!/usr/bin/env bun
/**
 * Agent Daemon
 *
 * Listens to Supabase realtime and triggers OpenClaw agents when:
 * 1. Tasks are assigned/updated
 * 2. Messages are posted (subscriber + @mention triggers)
 *
 * Events are queued for Heimdall (orchestrator) in parallel with
 * direct agent triggers (fallback until Heimdall takes over).
 */

import { SUPABASE_URL, TRIGGER_COOLDOWN } from "./daemon/config";
import { supabase, loadAgents } from "./daemon/db";
import {
  handleTaskCreated,
  handleTaskUpdated,
  handleMessageCreated,
} from "./daemon/handlers";
import { startAll, stopAll, cleanupStaleLocks } from "./daemon/intervals";
import { startHeimdallPoller, stopHeimdallPoller } from "./daemon/events";

// ── Realtime Listeners ──────────────────────────────────

function setupRealtimeListeners(): void {
  console.log("\n📡 Setting up realtime listeners...");

  supabase
    .channel("daemon-tasks")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "tasks" },
      (payload) => {
        handleTaskCreated(
          payload.new as {
            id: string;
            title: string;
            description?: string;
            assignee_ids: string[];
            status: string;
            agent_creator_id?: string;
            source?: Record<string, string> | null;
          },
        );
      },
    )
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "tasks" },
      (payload) => {
        handleTaskUpdated(
          payload.old as { assignee_ids?: string[]; status?: string },
          payload.new as {
            id: string;
            title: string;
            description?: string;
            assignee_ids: string[];
            status: string;
            agent_creator_id?: string;
          },
        );
      },
    )
    .subscribe((status) => {
      console.log(`   Tasks: ${status}`);
    });

  supabase
    .channel("daemon-messages")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "messages" },
      (payload) => {
        handleMessageCreated(
          payload.new as {
            id: string;
            task_id: string;
            content: string;
            mentions: string[];
            from_agent_id: string | null;
          },
        );
      },
    )
    .subscribe((status) => {
      console.log(`   Messages: ${status}`);
    });
}

// ── Main ────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log("🚀 Agent Daemon starting...");
  console.log(`   Supabase: ${SUPABASE_URL}`);
  console.log(`   Cooldown: ${TRIGGER_COOLDOWN / 1000}s per task/agent`);

  cleanupStaleLocks();
  await loadAgents();
  setupRealtimeListeners();
  startAll();
  startHeimdallPoller();

  console.log("\n✅ Watching for task assignments...\n");
}

process.on("SIGINT", () => {
  console.log("\n🛑 Shutting down...");
  stopAll();
  stopHeimdallPoller();
  process.exit(0);
});

main().catch(console.error);
