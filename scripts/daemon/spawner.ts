/**
 * Agent spawning with session locking.
 *
 * All agent triggers go through pingAgent(), which handles:
 * - Session lock acquire/release
 * - Queue if busy
 * - Heartbeat status update
 * - Process lifecycle
 */

import { spawn } from "child_process";
import { AGENT_TIMEOUT } from "./config";
import { supabase, agentsByName, setAgentActive } from "./db";
import {
  acquireSession,
  releaseSession,
  queueTrigger,
  runningAgents,
} from "./sessions";

interface PingOptions {
  agentName: string;
  taskId?: string;
  message: string;
  timeout?: number;
  /** Callback to retry if session busy */
  retryFn?: () => Promise<void>;
}

/**
 * Ping an agent with session locking and lifecycle management.
 * This is the ONE function all triggers use to reach agents.
 */
export async function pingAgent(opts: PingOptions): Promise<void> {
  const lockKey = opts.agentName.toLowerCase();

  // Update agent status to active
  const agentUuid = agentsByName.get(lockKey);
  if (agentUuid) {
    await setAgentActive(agentUuid);
  }

  // Acquire session lock
  if (!acquireSession(lockKey)) {
    if (opts.retryFn) {
      queueTrigger(lockKey, opts.retryFn);
    } else {
      console.log(`   ⏳ ${opts.agentName} busy, queuing ping`);
      queueTrigger(lockKey, () => pingAgent(opts));
    }
    return;
  }

  runningAgents.add(lockKey);

  // Build args
  const args = ["ping", lockKey];
  if (opts.taskId) {
    args.push("--task", opts.taskId);
  }
  args.push("--message", opts.message);

  const proc = spawn("mc", args, {
    timeout: opts.timeout || AGENT_TIMEOUT,
  });

  let stderr = "";
  proc.stderr?.on("data", (data: Buffer) => {
    stderr += data.toString();
  });

  proc.on("error", (err: Error) => {
    runningAgents.delete(lockKey);
    releaseSession(lockKey);
    console.error(`   ❌ Ping error for ${opts.agentName}:`, err.message);
  });

  proc.on("close", (code: number) => {
    runningAgents.delete(lockKey);
    releaseSession(lockKey);

    if (code !== 0) {
      if (isTokenLimitError(stderr)) {
        console.error(
          `   ❌ Token limit for ${opts.agentName} - OpenClaw should auto-compact`,
        );
      } else {
        console.error(
          `   ❌ ${opts.agentName} exited with code ${code}`,
        );
      }
    }
  });

  console.log(`   → ${opts.agentName} pinged`);

  // Log ping as agent_event for visibility in UI
  logPing(lockKey, agentUuid, opts.taskId, opts.message);
}

/**
 * Spawn openclaw agent directly (for triggerAgent with full message).
 * Handles session locking the same way as pingAgent.
 */
export async function spawnAgent(
  agentName: string,
  message: string,
  opts?: { retryFn?: () => Promise<void>; timeout?: number },
): Promise<void> {
  const lockKey = agentName.toLowerCase();

  const agentUuid = agentsByName.get(lockKey);
  if (agentUuid) {
    await setAgentActive(agentUuid);
  }

  if (!acquireSession(lockKey)) {
    if (opts?.retryFn) {
      queueTrigger(lockKey, opts.retryFn);
    } else {
      console.log(`   ⏳ ${agentName} busy, queuing spawn`);
      queueTrigger(lockKey, () => spawnAgent(agentName, message, opts));
    }
    return;
  }

  runningAgents.add(lockKey);

  const proc = spawn(
    "openclaw",
    ["agent", "--agent", lockKey, "--message", message],
    { timeout: opts?.timeout || AGENT_TIMEOUT },
  );

  let stderr = "";
  let stdout = "";
  proc.stderr?.on("data", (data: Buffer) => {
    stderr += data.toString();
  });
  proc.stdout?.on("data", (data: Buffer) => {
    stdout += data.toString();
  });

  proc.on("error", (err: Error) => {
    runningAgents.delete(lockKey);
    releaseSession(lockKey);
    console.error(`   ❌ Spawn error for ${agentName}:`, err.message);
  });

  proc.on("close", (code: number) => {
    runningAgents.delete(lockKey);
    releaseSession(lockKey);

    if (code !== 0) {
      if (isTokenLimitError(stderr)) {
        console.error(
          `   ❌ Token limit for ${agentName} - OpenClaw should auto-compact`,
        );
      } else if (code === 1 && stdout.length > 100) {
        console.log(
          `   ⚠️  ${agentName} finished with warnings (code ${code})`,
        );
      } else {
        const errorLine = stderr.split("\n")[0] || "Unknown error";
        console.error(`   ❌ ${agentName} error (code ${code}): ${errorLine}`);
      }
    } else {
      console.log(`   ✅ ${agentName} completed`);
    }
  });

  console.log(`   → ${agentName} spawned`);

  // Log spawn as agent_event for visibility in UI
  logPing(lockKey, agentUuid, undefined, message);
}

/**
 * Log a ping/spawn to agent_events so the UI can show internal coordination.
 * These are the "internal agent chat" entries — daemon→agent triggers.
 */
/**
 * Extract a human-readable summary from verbose agent prompts.
 * Templates are long (STEP 1, STEP 2...) but we only want the gist.
 */
function summarizeMessage(message: string): string {
  // Task assignment: extract just the task name
  const taskMatch = message.match(/^TASK: "(.+?)"/);
  if (taskMatch) return `New task: "${taskMatch[1]}"`;

  // Review notification
  const reviewMatch = message.match(/Task "(.+?)" is in review/);
  if (reviewMatch) return `Review: "${reviewMatch[1]}"`;

  // Rework
  if (message.includes("REWORK")) return "Task needs rework — tests failed";

  // Scrum master heartbeat
  if (message.includes("SCRUM MASTER")) return "Scrum master check-in";

  // Blocked response
  if (message.includes("ACTION REQUIRED: UNBLOCK")) return "Blocker resolved — continue work";

  // Reopened task
  if (message.includes("was reopened")) return "Task reopened — check new context";

  // Already short enough
  if (message.length <= 200) return message;

  // Fallback: first meaningful line
  const firstLine = message.split("\n").find((l) => l.trim().length > 10);
  return firstLine?.slice(0, 200) || message.slice(0, 200);
}

function logPing(
  agentName: string,
  agentUuid: string | undefined,
  taskId: string | undefined,
  message: string,
): void {
  const summary = summarizeMessage(message);

  supabase
    .from("agent_events")
    .insert({
      event_type: "agent_ping",
      task_id: taskId || null,
      target_agent_id: agentUuid || null,
      source_agent_id: null,
      payload: { message: summary, agent_name: agentName },
      priority: 3,
      status: "completed",
      result: { action: summary },
      processed_at: new Date().toISOString(),
    })
    .then(({ error }) => {
      if (error) {
        console.error(`   ⚠️ Failed to log ping event: ${error.message}`);
      }
    });
}

function isTokenLimitError(stderr: string): boolean {
  return (
    stderr.includes("token limit") ||
    stderr.includes("exceeded model token limit") ||
    (stderr.includes("requested:") && stderr.includes("limit:"))
  );
}
