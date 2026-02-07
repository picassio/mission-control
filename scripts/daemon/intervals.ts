/**
 * Periodic background jobs.
 */

import * as fs from "fs";
import * as path from "path";
import {
  CLEANUP_INTERVAL,
  STATUS_CHECK_INTERVAL,
  DOCUMENT_SCAN_INTERVAL,
  JARVIS_HEARTBEAT_INTERVAL,
  HEARTBEAT_TIMEOUT,
  JARVIS_TIMEOUT,
  AUTO_ARCHIVE_INTERVAL,
} from "./config";
import { supabase, agents, agentsByName } from "./db";
import { cleanupStaleTriggers, shouldTrigger, markTriggered } from "./sessions";
import { cleanupCompletedTaskSubscriptions } from "./db";
import { pingAgent } from "./spawner";
import * as tmpl from "./templates";
import { AGENTS_DIR } from "../shared/workspace";

const intervals: ReturnType<typeof setInterval>[] = [];

export function startAll(): void {
  startCleanup();
  startStatusMonitor();
  startDocumentScanner();
  startJarvisHeartbeat();
  startAutoArchive();
}

export function stopAll(): void {
  for (const interval of intervals) clearInterval(interval);
  intervals.length = 0;
}

// ── Cleanup ─────────────────────────────────────────────

function startCleanup(): void {
  intervals.push(
    setInterval(() => {
      const cleaned = cleanupStaleTriggers();
      if (cleaned > 0) {
        console.log(`🧹 Cleaned ${cleaned} stale trigger record(s)`);
      }
      cleanupCompletedTaskSubscriptions();
    }, CLEANUP_INTERVAL),
  );
}

// ── Agent Status Monitor ────────────────────────────────

async function updateAgentStatuses(): Promise<void> {
  try {
    const threshold = new Date(
      Date.now() - HEARTBEAT_TIMEOUT,
    ).toISOString();

    const { data: staleAgents } = await supabase
      .from("agents")
      .update({ status: "idle" })
      .eq("status", "active")
      .lt("last_heartbeat", threshold)
      .select("name");

    if (staleAgents?.length) {
      console.log(
        `\n⏰ Status: ${staleAgents.map((a) => a.name).join(", ")} → idle`,
      );
    }

    const { data: activeAgents } = await supabase
      .from("agents")
      .update({ status: "active" })
      .eq("status", "idle")
      .gte("last_heartbeat", threshold)
      .select("name");

    if (activeAgents?.length) {
      console.log(
        `\n💚 Status: ${activeAgents.map((a) => a.name).join(", ")} → active`,
      );
    }
  } catch (error) {
    console.error("Failed to update agent statuses:", error);
  }
}

function startStatusMonitor(): void {
  updateAgentStatuses();
  intervals.push(setInterval(updateAgentStatuses, STATUS_CHECK_INTERVAL));
}

// ── Document Scanner ────────────────────────────────────

async function scanAndRegisterDocuments(): Promise<void> {
  try {
    const scanDirs = ["deliverables", "research", "reports"];
    let newCount = 0;

    for (const [agentId, agent] of agents) {
      for (const dir of scanDirs) {
        const dirPath = path.join(AGENTS_DIR, agent.name.toLowerCase(), dir);
        if (!fs.existsSync(dirPath)) continue;

        const files = fs.readdirSync(dirPath).filter((f) => f.endsWith(".md"));
        for (const file of files) {
          const filePath = `${dir}/${file}`;

          const { data: existing } = await supabase
            .from("documents")
            .select("id")
            .eq("agent_id", agentId)
            .eq("file_path", filePath)
            .single();

          if (!existing) {
            const fullPath = path.join(dirPath, file);
            const stats = fs.statSync(fullPath);
            const content = fs.readFileSync(fullPath, "utf-8");
            const summary =
              content.length > 500
                ? content.substring(0, 500) + "..."
                : content;

            const title = file
              .replace(/\.md$/, "")
              .replace(/[-_]/g, " ")
              .replace(/\b\w/g, (c) => c.toUpperCase());

            const docType = dir === "research" ? "research" : "deliverable";

            let taskId: string | null = null;
            const { data: activeTask } = await supabase
              .from("tasks")
              .select("id, title")
              .contains("assignee_ids", [agentId])
              .in("status", ["in_progress", "review", "assigned"])
              .order("updated_at", { ascending: false })
              .limit(1)
              .single();

            if (activeTask) {
              taskId = activeTask.id;
            }

            await supabase.from("documents").insert({
              title,
              file_path: filePath,
              agent_id: agentId,
              author_id: agentId,
              type: docType,
              tags: [],
              file_size: stats.size,
              mime_type: "text/markdown",
              content: summary,
              task_id: taskId,
            });

            newCount++;
            console.log(`📄 Auto-registered: ${agent.name}/${filePath}`);
          }
        }
      }
    }

    if (newCount > 0) {
      console.log(`\n📚 Document scan: ${newCount} new document(s) registered`);
    }
  } catch (error) {
    console.error("Document scan failed:", error);
  }
}

function startDocumentScanner(): void {
  setTimeout(() => {
    scanAndRegisterDocuments();
    intervals.push(
      setInterval(scanAndRegisterDocuments, DOCUMENT_SCAN_INTERVAL),
    );
  }, 5000);
}

// ── Jarvis Heartbeat ────────────────────────────────────

async function jarvisHeartbeat(): Promise<void> {
  console.log(`\n💓 Jarvis heartbeat - checking active tasks...`);

  try {
    const { count, error } = await supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .not("status", "in", '("done","archived")');

    if (error) {
      console.error("   ❌ Failed to check tasks:", error.message);
      return;
    }
    if (!count) {
      console.log("   ✅ No active tasks to check");
      return;
    }

    console.log(`   📋 ${count} active task(s) - triggering Jarvis`);

    const jarvisId = agentsByName.get("jarvis");
    if (!jarvisId) return;

    if (!shouldTrigger("heartbeat-check", jarvisId)) {
      console.log("   ⏭️ Jarvis heartbeat on cooldown");
      return;
    }
    markTriggered("heartbeat-check", jarvisId);

    await pingAgent({
      agentName: "jarvis",
      message: tmpl.scrumMaster(),
      timeout: JARVIS_TIMEOUT,
    });
  } catch (error) {
    console.error("   ❌ Jarvis heartbeat failed:", error);
  }
}

function startJarvisHeartbeat(): void {
  if (JARVIS_HEARTBEAT_INTERVAL <= 0) {
    console.log("💓 Jarvis heartbeat disabled");
    return;
  }

  const mins = Math.round(JARVIS_HEARTBEAT_INTERVAL / 60000);
  console.log(`💓 Jarvis scrum master heartbeat enabled (every ${mins} min)`);

  setTimeout(() => {
    jarvisHeartbeat();
    intervals.push(
      setInterval(jarvisHeartbeat, JARVIS_HEARTBEAT_INTERVAL),
    );
  }, 60000);
}

// ── Auto-Archive ────────────────────────────────────────

function startAutoArchive(): void {
  async function archiveOldTasks(): Promise<void> {
    try {
      // Read config
      const { data: config } = await supabase
        .from("config")
        .select("value")
        .eq("key", "task_archive_days")
        .single();

      const days = config?.value ? Number(config.value) : 3;
      if (days <= 0) return; // disabled

      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - days);

      const { data, error } = await supabase
        .from("tasks")
        .update({
          status: "archived",
          archived_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("status", "done")
        .lt("updated_at", cutoff.toISOString())
        .select("id");

      if (error) {
        console.error("❌ Auto-archive error:", error.message);
        return;
      }

      if (data && data.length > 0) {
        console.log(`📦 Auto-archived ${data.length} task(s) (older than ${days} days)`);
      }
    } catch (err) {
      console.error("❌ Auto-archive failed:", err);
    }
  }

  // Run immediately on startup, then every hour
  archiveOldTasks();
  const id = setInterval(archiveOldTasks, AUTO_ARCHIVE_INTERVAL);
  intervals.push(id);
  console.log(`📦 Auto-archive: every ${AUTO_ARCHIVE_INTERVAL / 60000}min`);
}

// ── Startup Cleanup ─────────────────────────────────────

export function cleanupStaleLocks(): void {
  const openclawDir = path.join(
    process.env.HOME || "/home/ubuntu",
    ".openclaw",
    "agents",
  );
  if (!fs.existsSync(openclawDir)) return;

  let cleaned = 0;
  for (const agentDir of fs.readdirSync(openclawDir)) {
    const sessionsDir = path.join(openclawDir, agentDir, "sessions");
    if (!fs.existsSync(sessionsDir)) continue;

    for (const f of fs.readdirSync(sessionsDir).filter((f) => f.endsWith(".lock"))) {
      try {
        fs.unlinkSync(path.join(sessionsDir, f));
        cleaned++;
      } catch {
        /* already deleted */
      }
    }
  }
  if (cleaned > 0) {
    console.log(`🧹 Cleaned ${cleaned} stale session lock(s)`);
  }
}
