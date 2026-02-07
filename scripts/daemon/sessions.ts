/**
 * Session locking, trigger cooldowns, and deduplication.
 *
 * Prevents concurrent access to the same OpenClaw agent session
 * and rate-limits triggers to avoid flooding.
 */

import { TRIGGER_COOLDOWN, MAX_PROCESSED_IDS } from "./config";
import { resolveAgentId } from "./db";

// ── Session Locks ───────────────────────────────────────

const activeSessions: Set<string> = new Set();
const pendingTriggers: Map<string, () => Promise<void>> = new Map();

export function acquireSession(sessionId: string): boolean {
  if (activeSessions.has(sessionId)) return false;
  activeSessions.add(sessionId);
  return true;
}

export function releaseSession(sessionId: string): void {
  activeSessions.delete(sessionId);

  const pendingTrigger = pendingTriggers.get(sessionId);
  if (pendingTrigger) {
    pendingTriggers.delete(sessionId);
    console.log(`   📤 Processing queued trigger for session ${sessionId}`);
    pendingTrigger().catch((err) => {
      console.error(`   ❌ Pending trigger failed:`, err);
    });
  }
}

export function queueTrigger(
  sessionId: string,
  triggerFn: () => Promise<void>,
): void {
  pendingTriggers.set(sessionId, triggerFn);
  console.log(`   📥 Queued trigger for session ${sessionId}`);
}

// ── Trigger Cooldowns ───────────────────────────────────

const triggerTimestamps: Map<string, number> = new Map();
const triggeredTasks: Map<string, Set<string>> = new Map();
export const runningAgents: Set<string> = new Set();

export function shouldTrigger(taskId: string, agentId: string): boolean {
  const uuid = resolveAgentId(agentId);
  const key = `${taskId}:${uuid}`;
  const lastTrigger = triggerTimestamps.get(key);

  if (lastTrigger && Date.now() - lastTrigger < TRIGGER_COOLDOWN) {
    const remainingSec = Math.ceil(
      (TRIGGER_COOLDOWN - (Date.now() - lastTrigger)) / 1000,
    );
    console.log(
      `   ⏳ Cooldown: ${uuid} for this task (${remainingSec}s remaining)`,
    );
    return false;
  }

  if (runningAgents.has(uuid)) {
    console.log(`   ⏭️ Agent ${uuid} already running, skipping`);
    return false;
  }

  return true;
}

export function markTriggered(taskId: string, agentId: string): void {
  const uuid = resolveAgentId(agentId);
  const key = `${taskId}:${uuid}`;
  triggerTimestamps.set(key, Date.now());

  if (!triggeredTasks.has(taskId)) {
    triggeredTasks.set(taskId, new Set());
  }
  triggeredTasks.get(taskId)!.add(uuid);
}

export function clearCooldown(taskId: string, agentId: string): void {
  const uuid = resolveAgentId(agentId);
  triggerTimestamps.delete(`${taskId}:${uuid}`);
}

export function cleanupStaleTriggers(): number {
  const cutoff = Date.now() - TRIGGER_COOLDOWN * 2;
  let cleaned = 0;

  for (const [key, timestamp] of triggerTimestamps.entries()) {
    if (timestamp < cutoff) {
      triggerTimestamps.delete(key);
      cleaned++;

      const [taskId, agentId] = key.split(":");
      const taskSet = triggeredTasks.get(taskId);
      if (taskSet) {
        taskSet.delete(agentId);
        if (taskSet.size === 0) triggeredTasks.delete(taskId);
      }
    }
  }

  return cleaned;
}

// ── Message Deduplication ───────────────────────────────

const processedMessageIds: Set<string> = new Set();

export function isMessageProcessed(messageId: string): boolean {
  if (processedMessageIds.has(messageId)) return true;
  processedMessageIds.add(messageId);

  if (processedMessageIds.size > MAX_PROCESSED_IDS) {
    const recent = Array.from(processedMessageIds).slice(-900);
    processedMessageIds.clear();
    recent.forEach((id) => processedMessageIds.add(id));
  }

  return false;
}
