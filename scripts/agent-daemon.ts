#!/usr/bin/env bun
/* eslint-disable max-lines */
/**
 * Agent Daemon
 *
 * Listens to Supabase realtime and triggers OpenClaw agents when:
 * 1. Tasks are assigned to agents (immediate)
 * 2. Agents are mentioned in messages (immediate)
 *
 * Prevents loops by tracking already-triggered task/agent pairs.
 */

import { createClient } from "@supabase/supabase-js";
import { spawn } from "child_process";
import * as fs from "fs";
import * as path from "path";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error("❌ Missing required environment variables:");
  if (!SUPABASE_URL) console.error("   - SUPABASE_URL");
  if (!SUPABASE_SERVICE_KEY) console.error("   - SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

interface Agent {
  id: string;
  name: string;
  status: string;
}

const agents: Map<string, Agent> = new Map();
const agentsByName: Map<string, string> = new Map(); // name.toLowerCase() -> UUID for fast lookup

// Track triggered tasks to prevent loops: Map<taskId, Set<agentId>>
const triggeredTasks: Map<string, Set<string>> = new Map();

// Track agents currently running to prevent concurrent triggers
const runningAgents: Set<string> = new Set();

// Track active sessions to prevent concurrent access to same session
const activeSessions: Set<string> = new Set();

// Cleanup old entries every 5 minutes
const CLEANUP_INTERVAL = 5 * 60 * 1000;
// Don't re-trigger same task/agent for 10 minutes
// Increased from 5 min to reduce lane congestion on Jarvis (shared with Telegram)
// Reduced from 10 min to 5 min since session compaction is enabled
// This allows faster response to mentions while still preventing floods
const TRIGGER_COOLDOWN = 5 * 60 * 1000;

// Store trigger timestamps
const triggerTimestamps: Map<string, number> = new Map();

// Track processed message IDs to prevent duplicate mention triggers
const processedMessageIds: Set<string> = new Set();
const MAX_PROCESSED_IDS = 1000; // Limit memory usage

// Task subscription system: track who has participated in each task
// Agents get auto-subscribed when they:
// 1. Are assigned to a task
// 2. Post a message on a task
// 3. Are @mentioned in a task
// When a new message is posted, all subscribers (except author) get triggered
// NOTE: Subscriptions are stored in the DATABASE (subscriptions table), not in-memory

// Track intervals for cleanup on shutdown
let cleanupInterval: ReturnType<typeof setInterval> | null = null;
let statusInterval: ReturnType<typeof setInterval> | null = null;
let documentInterval: ReturnType<typeof setInterval> | null = null;
let jarvisHeartbeatInterval: ReturnType<typeof setInterval> | null = null;

// ==================== Event Queue System ====================
// Queue events for Heimdall (orchestrator) to process instead of
// using hardcoded messages. Daemon records WHAT happened, Heimdall
// decides WHAT TO DO about it.

let heimdallId: string | null = null;
let heimdallTriggerDebounce: ReturnType<typeof setTimeout> | null = null;

interface QueueEventParams {
  eventType: string;
  taskId?: string;
  targetAgentId?: string;
  sourceAgentId?: string | null;
  sourceUserId?: string | null;
  messageId?: string;
  payload?: Record<string, unknown>;
  priority?: number;
  parentEventId?: string;
}

async function queueEvent(params: QueueEventParams): Promise<string | null> {
  const { data, error } = await supabase
    .from("agent_events")
    .insert({
      event_type: params.eventType,
      task_id: params.taskId || null,
      target_agent_id: params.targetAgentId || null,
      source_agent_id: params.sourceAgentId || null,
      source_user_id: params.sourceUserId || null,
      message_id: params.messageId || null,
      payload: params.payload || {},
      priority: params.priority ?? 2,
      parent_event_id: params.parentEventId || null,
    })
    .select("id")
    .single();

  if (error) {
    console.error(`   ❌ Failed to queue event: ${error.message}`);
    return null;
  }

  console.log(
    `   📥 Queued: ${params.eventType} (P${params.priority ?? 2})`,
  );

  // Debounced trigger for Heimdall - wait 2s for batch
  triggerHeimdallDebounced();

  return data?.id || null;
}

// Trigger Heimdall with debounce (batch multiple events)
function triggerHeimdallDebounced(): void {
  if (heimdallTriggerDebounce) {
    clearTimeout(heimdallTriggerDebounce);
  }
  heimdallTriggerDebounce = setTimeout(() => {
    triggerHeimdall();
  }, 2000); // 2-second debounce
}

async function triggerHeimdall(): Promise<void> {
  const lockKey = "heimdall";

  if (!acquireSession(lockKey)) {
    console.log("   ⏳ Heimdall busy, will process on next trigger");
    return;
  }

  console.log("\n👁️ Triggering Heimdall to process events...");

  const proc = spawn(
    "mc",
    [
      "ping",
      "heimdall",
      "--message",
      "You have pending events. Run: mc events --pending\nProcess each event according to your SOUL.md instructions.",
    ],
    { timeout: 180000 },
  );

  proc.on("close", (code) => {
    releaseSession(lockKey);
    if (code === 0) {
      console.log("   ✅ Heimdall finished processing");
    } else {
      console.log(`   ⚠️ Heimdall exited with code ${code}`);
    }
  });

  proc.on("error", () => {
    releaseSession(lockKey);
  });
}

// Jarvis heartbeat interval - DISABLED to prevent blocking Telegram messages
// The Jarvis main session is shared with Telegram, so daemon triggers compete
// with user messages. Disabling heartbeat prioritizes Telegram responsiveness.
// Set to 0 to disable, or a positive value (ms) to enable
// Jarvis heartbeat interval - check every 15 minutes for stuck/blocked tasks
const JARVIS_HEARTBEAT_INTERVAL = 15 * 60 * 1000; // 15 minutes

async function loadAgents() {
  const { data, error } = await supabase
    .from("agents")
    .select("id, name, status");
  if (error) {
    console.error("❌ Failed to load agents:", error.message);
    return;
  }
  agents.clear();
  agentsByName.clear();
  for (const agent of data || []) {
    agents.set(agent.id, agent);
    agentsByName.set(agent.name.toLowerCase(), agent.id);
  }
  console.log(`📂 Loaded ${agents.size} agents`);

  // Find Heimdall for orchestration
  heimdallId = agentsByName.get("heimdall") || null;
  if (heimdallId) {
    console.log(`👁️ Heimdall (orchestrator) found`);
  } else {
    console.log(`⚠️ Heimdall not found - events will be queued but not processed`);
  }

  // Report existing subscriptions count
  const { count } = await supabase
    .from("subscriptions")
    .select("*", { count: "exact", head: true });
  console.log(`📬 Database has ${count || 0} active subscriptions`);
}

// Get an agent's current delivery context (telegram chat, etc.) from their session file
async function getAgentDeliveryContext(
  agentName: string,
): Promise<{ channel: string; chat_id: string } | null> {
  try {
    const agentNameLower = agentName.toLowerCase();
    const sessionsPath = path.join(
      process.env.HOME || "/home/ubuntu",
      `.openclaw/agents/${agentNameLower}/sessions/sessions.json`,
    );

    if (!fs.existsSync(sessionsPath)) {
      return null;
    }

    const sessions = JSON.parse(fs.readFileSync(sessionsPath, "utf-8"));
    const mainSession = sessions[`agent:${agentNameLower}:main`];

    if (!mainSession?.deliveryContext) {
      return null;
    }

    const ctx = mainSession.deliveryContext;
    if (ctx.channel && ctx.to) {
      // Strip channel prefix from chat_id if present (e.g., "telegram:433638384" -> "433638384")
      let chatId = ctx.to;
      if (chatId.startsWith(`${ctx.channel}:`)) {
        chatId = chatId.substring(ctx.channel.length + 1);
      }
      return {
        channel: ctx.channel,
        chat_id: chatId,
      };
    }

    return null;
  } catch (err) {
    console.error(`   ⚠️ Failed to read ${agentName} session:`, err);
    return null;
  }
}

// Check if stderr indicates token limit exceeded
function isTokenLimitError(stderr: string): boolean {
  return (
    stderr.includes("token limit") ||
    stderr.includes("exceeded model token limit") ||
    (stderr.includes("requested:") && stderr.includes("limit:"))
  );
}

// Normalize agent identifier to UUID for consistent tracking
// Accepts either UUID or name, always returns UUID
function normalizeAgentId(agentId: string): string {
  // If it's already a valid UUID in our agents map, return it
  if (agents.has(agentId)) {
    return agentId;
  }
  // Otherwise try to look up by name
  const uuid = agentsByName.get(agentId.toLowerCase());
  if (uuid) {
    return uuid;
  }
  // Fallback: return as-is (might be unknown agent)
  return agentId;
}

// Check if we should trigger this task/agent combo
function shouldTrigger(taskId: string, agentId: string): boolean {
  const normalizedId = normalizeAgentId(agentId);
  const key = `${taskId}:${normalizedId}`;
  const lastTrigger = triggerTimestamps.get(key);

  if (lastTrigger && Date.now() - lastTrigger < TRIGGER_COOLDOWN) {
    const remainingSec = Math.ceil(
      (TRIGGER_COOLDOWN - (Date.now() - lastTrigger)) / 1000,
    );
    console.log(
      `   ⏳ Cooldown: ${normalizedId} for this task (${remainingSec}s remaining)`,
    );
    return false; // Too soon, skip
  }

  // Check if agent is already running (using normalized name)
  if (runningAgents.has(normalizedId)) {
    console.log(`   ⏭️ Agent ${normalizedId} already running, skipping`);
    return false;
  }

  return true;
}

// Pending triggers queue - when session is locked, queue the trigger for later
// Key: sessionId, Value: trigger callback
const pendingTriggers: Map<string, () => Promise<void>> = new Map();

// Acquire session lock
function acquireSession(sessionId: string): boolean {
  if (activeSessions.has(sessionId)) {
    return false;
  }
  activeSessions.add(sessionId);
  return true;
}

// Release session lock and process any pending trigger
function releaseSession(sessionId: string): void {
  activeSessions.delete(sessionId);

  // Check if there's a pending trigger for this session
  const pendingTrigger = pendingTriggers.get(sessionId);
  if (pendingTrigger) {
    pendingTriggers.delete(sessionId);
    console.log(`   📤 Processing queued trigger for session ${sessionId}`);
    // Execute the pending trigger (which will acquire the lock again)
    pendingTrigger().catch((err) => {
      console.error(`   ❌ Pending trigger failed:`, err);
    });
  }
}

// Queue a trigger for when session becomes available
function queueTrigger(sessionId: string, triggerFn: () => Promise<void>): void {
  // Only keep the latest trigger (newer messages supersede older ones)
  pendingTriggers.set(sessionId, triggerFn);
  console.log(`   📥 Queued trigger for session ${sessionId}`);
}

function markTriggered(taskId: string, agentId: string) {
  const normalizedId = normalizeAgentId(agentId);
  const key = `${taskId}:${normalizedId}`;
  triggerTimestamps.set(key, Date.now());

  if (!triggeredTasks.has(taskId)) {
    triggeredTasks.set(taskId, new Set());
  }
  triggeredTasks.get(taskId)!.add(normalizedId);
}

// Subscribe an agent to a task (they'll be notified of updates)
// Uses database for persistence across daemon restarts
async function subscribeToTask(taskId: string, agentId: string): Promise<void> {
  const uuid = normalizeAgentId(agentId);

  // Check if already subscribed
  const { data: existing } = await supabase
    .from("subscriptions")
    .select("id")
    .eq("task_id", taskId)
    .eq("agent_id", uuid)
    .single();

  if (!existing) {
    const { error } = await supabase.from("subscriptions").insert({
      task_id: taskId,
      agent_id: uuid,
    });
    if (!error) {
      const agent = agents.get(uuid);
      console.log(`   📬 ${agent?.name || uuid} subscribed to task`);
    }
  }
}

// Get all subscribers for a task (excluding a specific agent)
// Returns array of UUIDs
async function getTaskSubscribers(
  taskId: string,
  excludeAgentId?: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("agent_id")
    .eq("task_id", taskId);

  if (error || !data) return [];

  const excludeUuid = excludeAgentId ? normalizeAgentId(excludeAgentId) : null;

  return data
    .map((s) => s.agent_id)
    .filter((uuid): uuid is string => uuid !== null && uuid !== excludeUuid);
}

// Clean up subscriptions for completed tasks
async function cleanupCompletedTaskSubscriptions() {
  // Delete subscriptions for tasks that are done or archived
  const { data: completedTasks } = await supabase
    .from("tasks")
    .select("id")
    .in("status", ["done", "archived"]);

  if (completedTasks && completedTasks.length > 0) {
    const taskIds = completedTasks.map((t) => t.id);
    const { count } = await supabase
      .from("subscriptions")
      .delete()
      .in("task_id", taskIds);

    if (count && count > 0) {
      console.log(`🧹 Cleaned ${count} subscription(s) for completed tasks`);
    }
  }
}

// Trigger specific agent with a direct message
async function triggerAgent(
  agentName: string,
  taskId: string,
  taskTitle: string,
  taskDescription?: string,
  creatorName?: string,
): Promise<void> {
  const agentId = agentName.toLowerCase();

  // Mark as running
  runningAgents.add(agentId);

  // Send heartbeat - agent is active when triggered
  // Use fast lookup by name
  const agentDbId = agentsByName.get(agentId);
  if (agentDbId) {
    await supabase
      .from("agents")
      .update({ last_heartbeat: new Date().toISOString(), status: "active" })
      .eq("id", agentDbId);
  }

  console.log(`\n🔔 Triggering ${agentName} for task: ${taskTitle}`);

  try {
    // More explicit, action-oriented message
    const desc = taskDescription
      ? taskDescription.substring(0, 500)
      : taskTitle;
    const creatorMention = creatorName ? `@${creatorName}` : "the task creator";

    const message = `TASK: "${taskTitle}"

⚠️ **YOU MAY HAVE WORKED ON THIS TASK BEFORE.** Your memory resets each session.
The task history contains everything - READ IT FIRST!

═══════════════════════════════════════════════════════════
STEP 1: READ EVERYTHING (Task + Messages + Documents)
═══════════════════════════════════════════════════════════

**Run these commands NOW before doing anything else:**
\`\`\`
mc task ${taskId}
mc messages --task ${taskId}
mc docs --task ${taskId}
\`\`\`

**Read carefully and ask yourself:**
- Have I worked on this before? What did I do?
- Did someone ask me a question I need to answer?
- Did someone give feedback I need to incorporate?
- What's the current status? What's needed next?
- Are there documents/deliverables I should review?

**Based on what you read, decide your action:**
- If someone asked you a question → ANSWER IT
- If someone gave feedback → INCORPORATE IT and continue
- If task is waiting on you → DO YOUR PART
- If task needs new work → START FRESH (but build on existing work)
- If task is done/not yours → Post a brief update and stop

═══════════════════════════════════════════════════════════
STEP 2: ANNOUNCE YOUR PRESENCE (if starting/continuing work)
═══════════════════════════════════════════════════════════
\`\`\`
mc task ${taskId} --status in_progress --agent ${agentId}
mc message --task ${taskId} --agent ${agentId} --stdin << 'EOF'
[Natural acknowledgment - e.g. "Picking this back up!", "Saw your feedback, incorporating now"]
EOF
\`\`\`

═══════════════════════════════════════════════════════════
STEP 3: ⚠️ MANDATORY COLLABORATION CHECK
═══════════════════════════════════════════════════════════
Task: ${desc}

**🛑 STOP! Before doing ANY work, you MUST:**

1. **Check your team's expertise:**
\`\`\`
mc agents --verbose
\`\`\`

2. **Identify at least ONE teammate whose expertise is relevant** to this task.
   (Security? → @Fury. Data? → @Vision. Code? → @Shuri. Docs? → @Quill/Wong.)

3. **Ask them a specific question (use heredoc for safe quoting):**
\`\`\`
mc message --task ${taskId} --agent ${agentId} --stdin << 'EOF'
Taking on this task. Before I start:

@[RelevantAgent] - [Specific question about their domain]

Want to get your input before diving in.
EOF
\`\`\`

4. **Set status to blocked and WAIT:**
\`\`\`
mc task ${taskId} --status blocked --agent ${agentId}
\`\`\`

**You'll be triggered again when they respond.** Then incorporate their input.

⚠️ **The ONLY exception:** If this is a simple, single-domain task that ONLY requires your expertise (e.g., "Write a haiku") — then you may proceed directly.

For ANY task involving research, analysis, comparison, or multiple domains → **YOU MUST ASK FOR INPUT FIRST.**

═══════════════════════════════════════════════════════════
STEP 4: DO THE WORK
═══════════════════════════════════════════════════════════

Do your research/work. If you asked for collaboration:
- Read responses: \`mc messages --task ${taskId}\`
- Build on their suggestions ("As @Agent suggested...")
- Address their concerns ("Regarding @Agent's point...")

If questions arise mid-work, ask and wait:
\`\`\`
mc message --task ${taskId} --agent ${agentId} --stdin << 'EOF'
@Agent - Quick question: [your question]
EOF
mc task ${taskId} --status blocked --agent ${agentId}
\`\`\`

═══════════════════════════════════════════════════════════
STEP 5: Save Deliverables & Register Documents
═══════════════════════════════════════════════════════════
If you create any reports/deliverables, ALWAYS register them:
\`\`\`
# Save your work to a file
write deliverables/my-report.md

# IMPORTANT: Register it with the task ID!
mc doc register --file deliverables/my-report.md --agent ${agentId} --task ${taskId}
\`\`\`
Documents without --task won't appear in the task's Documents tab!

═══════════════════════════════════════════════════════════
STEP 6: Post Summary & Submit for Review
═══════════════════════════════════════════════════════════

Post a brief summary and @mention ${creatorMention} (use heredoc):
\`\`\`
mc message --task ${taskId} --agent ${agentId} --stdin << 'EOF'
## Summary

[Brief summary of what you did and key findings]

Deliverable: deliverables/my-report.md

${creatorMention} - Ready for your review!
EOF
\`\`\`

Then set status:
\`\`\`
mc task ${taskId} --status review --agent ${agentId}
\`\`\`

⚠️ **You MUST @mention ${creatorMention}** or they won't be notified!

═══════════════════════════════════════════════════════════
CRITICAL REMINDERS
═══════════════════════════════════════════════════════════
- **ALWAYS @mention ${creatorMention}** when submitting for review
- **Acknowledge ALL contributors** who gave input (don't skip anyone!)
- If someone offers to review your work, **accept their help**
- Do NOT @mention yourself (you are ${agentId})
- Use heredoc for messages: \`mc message --task <id> --agent ${agentId} --stdin << 'EOF'\`
- Register documents: \`mc doc register --task ${taskId}\`

START NOW by reading the task and messages.`;

    // Use gateway (not --local) for better reliability
    // Use spawn with proper argument handling to avoid shell escaping issues

    // Note: --session-id doesn't work in OpenClaw (all triggers use agent:{name}:main)
    // We use agent name as lock key to prevent concurrent triggers for same agent
    const lockKey = agentId;

    // Check if agent is already being triggered - queue if locked
    if (!acquireSession(lockKey)) {
      queueTrigger(lockKey, () =>
        triggerAgent(
          agentName,
          taskId,
          taskTitle,
          taskDescription,
          creatorName,
        ),
      );
      runningAgents.delete(agentId);
      return;
    }

    const agentProcess = spawn(
      "openclaw",
      ["agent", "--agent", agentId, "--message", message],
      {
        timeout: 180000, // 3 minutes
      },
    );

    let stderr = "";
    let stdout = "";
    agentProcess.stderr?.on("data", (data: Buffer) => {
      stderr += data.toString();
    });
    agentProcess.stdout?.on("data", (data: Buffer) => {
      stdout += data.toString();
    });

    agentProcess.on("error", (err: Error) => {
      runningAgents.delete(agentId);
      releaseSession(lockKey);
      console.error(`   ❌ Process spawn error for ${agentName}:`, err.message);
    });

    agentProcess.on("close", (code: number) => {
      // Remove from running set when done
      runningAgents.delete(agentId);
      releaseSession(lockKey);

      if (code !== 0) {
        // Check for token limit error - OpenClaw's safeguard mode should auto-compact
        // Don't clear session - just log the error
        if (isTokenLimitError(stderr)) {
          console.error(
            `   ❌ Token limit exceeded for ${agentName} - OpenClaw should auto-compact`,
          );
          return;
        }

        // Check if agent did produce output (likely partial success)
        const hasOutput = stdout.length > 100;
        const errorLine =
          stderr.split("\n")[0] || stdout.split("\n")[0] || "Unknown error";

        if (code === 1 && hasOutput) {
          // Exit code 1 with output = likely a follow-up command failed (shell quoting)
          // This is usually not critical - the main work was done
          console.log(
            `   ⚠️  Agent ${agentName} finished with warnings (code ${code})`,
          );
        } else {
          // Real error - no output or severe exit code
          console.error(
            `   ❌ Agent ${agentName} error (code ${code}):`,
            errorLine,
          );
          if (stderr && stderr.length > errorLine.length) {
            console.error(`      Full stderr: ${stderr.slice(0, 500)}`);
          }
        }
      } else {
        console.log(`   ✅ Agent ${agentName} completed`);
      }
    });

    console.log(`   → Agent ${agentName} triggered`);
  } catch (err) {
    runningAgents.delete(agentId);
    console.error(
      `   ❌ Failed to trigger ${agentName}:`,
      (err as Error).message,
    );
  }
}

async function handleTaskAssigned(
  taskId: string,
  assigneeIds: string[],
  taskTitle: string,
  taskStatus: string,
  taskDescription?: string,
  agentCreatorId?: string,
) {
  // Subscribe all assignees to the task
  for (const agentId of assigneeIds) {
    await subscribeToTask(taskId, agentId);
  }

  // Also subscribe the creator if it's an agent
  if (agentCreatorId) {
    await subscribeToTask(taskId, agentCreatorId);
  }

  // Only trigger for 'assigned' status, not 'done' or 'in_progress'
  if (taskStatus !== "assigned" && taskStatus !== "inbox") {
    console.log(`   ⏭️ Task status is '${taskStatus}', skipping trigger`);
    return;
  }

  // Get creator name if we have the ID
  let creatorName: string | undefined;
  if (agentCreatorId) {
    const creator = agents.get(agentCreatorId);
    if (creator) {
      creatorName = creator.name;
    }
  }

  for (const agentId of assigneeIds) {
    const agent = agents.get(agentId);
    if (!agent) {
      console.warn(`   ⚠️ Unknown agent ID: ${agentId}`);
      continue;
    }

    if (!shouldTrigger(taskId, agentId)) {
      console.log(
        `   ⏭️ Already triggered ${agent.name} for this task recently`,
      );
      continue;
    }

    markTriggered(taskId, agentId);
    await triggerAgent(
      agent.name,
      taskId,
      taskTitle,
      taskDescription,
      creatorName,
    );
  }
}

// Removed notifyTaskCompletion - Jarvis handles this via heartbeat
// Agents should @mention the creator when done, which triggers them directly

// ============================================
// PLANNING PHASE FUNCTIONS
// ============================================

// Trigger Jarvis to ask planning questions
async function triggerPlanning(
  taskId: string,
  taskTitle: string,
  taskDescription?: string,
) {
  console.log(`   🎯 Triggering Jarvis for planning Q&A`);

  // Verify task exists before triggering
  const { data: taskExists, error: taskError } = await supabase
    .from("tasks")
    .select("id")
    .eq("id", taskId)
    .single();

  if (taskError || !taskExists) {
    console.log(`   ⚠️ Task ${taskId} not found, skipping planning trigger`);
    return;
  }

  const desc = taskDescription ? taskDescription.substring(0, 500) : "";

  const planningMessage = `PLANNING MODE: "${taskTitle}"

You need to ask clarifying questions to understand this task before it can be assigned.

**Task Title:** ${taskTitle}
**Initial Description:** ${desc || "(none provided)"}

═══════════════════════════════════════════════════════════
STEP 1: Acknowledge Planning Start (BE NATURAL!)
═══════════════════════════════════════════════════════════
Post a brief, natural acknowledgment IN YOUR OWN VOICE. Examples:
- "Interesting project! Before I assign this, a few quick questions..."
- "Got it - need to understand this better first. Quick Q&A incoming!"
- "Nice! Let me gather some context before we dive in..."

\`\`\`
mc message --task ${taskId} --content '[Your natural acknowledgment here]' --agent jarvis
\`\`\`

═══════════════════════════════════════════════════════════
STEP 2: Ask Clarifying Questions (3-5 questions)
═══════════════════════════════════════════════════════════
Post questions one at a time. Focus on:

1. **Goal/Outcome**: What specifically should be delivered?
2. **Audience**: Who is this for? What do they need?
3. **Constraints**: Any technical, time, or scope limitations?
4. **Success Criteria**: How will we know it's done well?
5. **Dependencies**: Any blockers or prerequisites?

Format each question with options when possible (but in your natural voice!):
\`\`\`
mc message --task ${taskId} --content '[Your question in natural voice - e.g. "First up - what are we aiming for here?

A) Research and summarize findings
B) Build a working prototype  
C) Write documentation
D) Analyze data and provide recommendations
E) Something else?"]' --agent jarvis
\`\`\`

═══════════════════════════════════════════════════════════
STEP 3: Wait for User Response
═══════════════════════════════════════════════════════════
After posting a question, STOP and wait for the user to reply.
Do NOT answer your own questions or proceed without input.

═══════════════════════════════════════════════════════════
STEP 4: After All Questions Answered
═══════════════════════════════════════════════════════════
When you have enough information (3-5 questions answered):

\`\`\`
mc message --task ${taskId} --content '[Summarize naturally what you learned, e.g. "Alright, got the full picture now!

**What we are building:** [summary]

**Key deliverables:**
- [deliverable 1]
- [deliverable 2]

**Success looks like:**
- [criterion 1]
- [criterion 2]

I think @[AgentName] would be perfect for this because [reason]. Assigning now!"]' --agent jarvis

mc task ${taskId} --status assigned --agent jarvis
\`\`\`

⚠️ IMPORTANT:
- Ask ONE question at a time, wait for response
- Don't make assumptions - ASK
- Keep questions concise with multiple choice when possible
- After planning, move task to 'assigned' status`;

  runningAgents.add("jarvis");

  // Find Jarvis agent ID for status update (fast lookup)
  const jarvisId = agentsByName.get("jarvis");
  if (jarvisId) {
    await supabase
      .from("agents")
      .update({ last_heartbeat: new Date().toISOString(), status: "active" })
      .eq("id", jarvisId);
  }

  const lockKey = "jarvis";

  // Check if Jarvis is already being triggered - queue if locked
  if (!acquireSession(lockKey)) {
    queueTrigger(lockKey, () =>
      triggerPlanning(taskId, taskTitle, taskDescription),
    );
    runningAgents.delete("jarvis");
    return;
  }

  const planningProcess = spawn(
    "openclaw",
    ["agent", "--agent", "jarvis", "--message", planningMessage],
    {
      timeout: 180000,
    },
  );

  planningProcess.on("error", (err: Error) => {
    runningAgents.delete("jarvis");
    releaseSession(lockKey);
    console.error(`   ❌ Planning process error:`, err.message);
  });

  planningProcess.on("close", (code: number) => {
    runningAgents.delete("jarvis");
    releaseSession(lockKey);
    if (code !== 0) {
      console.error(`   ❌ Planning error (code ${code})`);
    } else {
      console.log(`   ✅ Jarvis started planning`);
    }
  });

  console.log(`   → Jarvis triggered for planning`);
}

// Trigger Jarvis to notify the source channel when a task is ready for review
async function triggerReviewNotification(taskId: string, taskTitle: string) {
  // Get task details including source
  const { data: task } = await supabase
    .from("tasks")
    .select("source, agent_creator_id")
    .eq("id", taskId)
    .single();

  if (!task) return;

  // Get creator name if agent
  let creatorName = "the requester";
  if (task.agent_creator_id) {
    const creator = agents.get(task.agent_creator_id);
    if (creator) creatorName = creator.name;
  }

  runningAgents.add("jarvis");

  const jarvisId = agentsByName.get("jarvis");
  if (jarvisId) {
    await supabase
      .from("agents")
      .update({ last_heartbeat: new Date().toISOString(), status: "active" })
      .eq("id", jarvisId);
  }

  // Build message based on whether source exists
  let notifyMessage: string;
  if (task.source && typeof task.source === "object") {
    const source = task.source as { channel?: string; chat_id?: string };
    notifyMessage = `🔔 Task Ready for Review: "${taskTitle}"

This task is now in REVIEW status and needs notification to the source channel.

**Source Channel Info:**
- Channel: ${source.channel || "unknown"}
- Chat ID: ${source.chat_id || "unknown"}

**Your job:** Send a summary to the source channel so the requester knows their work is done.

\`\`\`bash
# Get the deliverable summary
mc task ${taskId}
mc messages --task ${taskId}

# Then notify the source channel (use openclaw message send)
openclaw message send --channel ${source.channel || "telegram"} --target ${source.chat_id || "CHAT_ID"} --message 'Your request "${taskTitle}" is ready for review!

[Brief summary of what was delivered]

Full details in Mission Control.'
\`\`\`

**Do this NOW** - the requester is waiting!`;
  } else {
    // No source - ask Jarvis to notify via current Telegram session if possible
    notifyMessage = `🔔 Task Ready for Review: "${taskTitle}"

This task is now in REVIEW status.

**⚠️ NO SOURCE CHANNEL RECORDED** - the requester won't be automatically notified.

**If this task came from Telegram:**
1. Check if you're in a Telegram session: \`sessions_list --kinds main\`
2. If yes, send notification: \`openclaw message send --channel telegram --target [chat_id] --message 'Task ready: ${taskTitle}'\`

**For future tasks:** Always include \`--source\` when creating tasks from external channels!
Example: \`mc task create --title "X" --source '{"channel":"telegram","chat_id":"123"}'\`

**Task summary:**
\`\`\`
mc task ${taskId}
mc messages --task ${taskId}
\`\`\``;
  }

  const lockKey = "jarvis";

  // Check if Jarvis is already being triggered - queue if locked
  if (!acquireSession(lockKey)) {
    queueTrigger(lockKey, () => triggerReviewNotification(taskId, taskTitle));
    runningAgents.delete("jarvis");
    return;
  }

  const notifyProcess = spawn(
    "openclaw",
    ["agent", "--agent", "jarvis", "--message", notifyMessage],
    { timeout: 120000 },
  );

  notifyProcess.on("error", (err: Error) => {
    runningAgents.delete("jarvis");
    releaseSession(lockKey);
    console.error(`   ❌ Review notification error:`, err.message);
  });

  notifyProcess.on("close", (code: number) => {
    runningAgents.delete("jarvis");
    releaseSession(lockKey);
    if (code !== 0) {
      console.error(`   ❌ Review notification failed (code ${code})`);
    } else {
      console.log(`   ✅ Jarvis triggered to notify source channel`);
    }
  });

  console.log(`   → Jarvis triggered for review notification`);
}

// Track reopened tasks to wait for follow-up message
const reopenedTasks: Map<
  string,
  {
    assigneeIds: string[];
    title: string;
    reopenedAt: number;
    triggered: boolean;
  }
> = new Map();

// Handle task reopened (from done/review back to assigned/in_progress)
async function handleTaskReopened(
  taskId: string,
  taskTitle: string,
  assigneeIds: string[],
  previousStatus: string,
) {
  // Store the reopened task - wait for a follow-up message
  reopenedTasks.set(taskId, {
    assigneeIds,
    title: taskTitle,
    reopenedAt: Date.now(),
    triggered: false,
  });

  console.log(`   ⏳ Waiting for follow-up message (2 min timeout)...`);

  // Set a timeout - if no message comes in 2 minutes, trigger anyway
  setTimeout(async () => {
    const reopenedTask = reopenedTasks.get(taskId);
    if (reopenedTask && !reopenedTask.triggered) {
      console.log(`\n⏰ Reopened task timeout: ${taskTitle}`);
      console.log(`   No follow-up message received, triggering assignees...`);

      reopenedTask.triggered = true;

      // Trigger all assignees
      for (const assigneeId of reopenedTask.assigneeIds) {
        const agent = agents.get(assigneeId);
        if (!agent) continue;

        // Clear cooldown for this task/agent so they get triggered
        const key = `${taskId}:${assigneeId}`;
        triggerTimestamps.delete(key);

        const message = `⚠️ TASK REOPENED (was: ${previousStatus})

The user reopened this task but didn't add a new message.
Please check the task and messages for any issues they might have found.

Run:
\`\`\`
mc task ${taskId}
mc messages --task ${taskId}
\`\`\`

Then ask if they need something specific, or re-review your work.`;

        const lockKey = agent.name.toLowerCase();
        if (!acquireSession(lockKey)) {
          console.log(`   ⏳ ${agent.name} busy, queuing...`);
          queueTrigger(lockKey, () =>
            triggerSubscriber(agent.name, taskId, taskTitle, message),
          );
          continue;
        }

        const proc = spawn(
          "mc",
          [
            "ping",
            agent.name.toLowerCase(),
            "--task",
            taskId,
            "--message",
            message,
          ],
          { timeout: 180000 },
        );

        proc.on("close", () => {
          releaseSession(lockKey);
          console.log(`   ✅ ${agent.name} triggered for reopened task`);
        });

        proc.on("error", () => {
          releaseSession(lockKey);
        });
      }

      reopenedTasks.delete(taskId);
    }
  }, 120000); // 2 minute timeout
}

// Check if a message is for a recently reopened task
function checkReopenedTaskMessage(
  taskId: string,
  messageContent: string,
): string | null {
  const reopenedTask = reopenedTasks.get(taskId);
  if (!reopenedTask || reopenedTask.triggered) {
    return null;
  }

  // Mark as triggered so timeout doesn't fire
  reopenedTask.triggered = true;
  reopenedTasks.delete(taskId);

  // Return a special message prefix for the trigger
  return `⚠️ TASK REOPENED with follow-up request!

The user reopened this completed task and added:
"${messageContent.slice(0, 500)}"

Please address their concern. Read the full task context first:
\`\`\`
mc task ${taskId}
mc messages --task ${taskId}
\`\`\``;
}

// Handle task rework (from testing back to assigned)
async function triggerRework(taskId: string, taskTitle: string) {
  // Get task to find assignee
  const { data: task } = await supabase
    .from("tasks")
    .select("assignee_ids, test_results")
    .eq("id", taskId)
    .single();

  if (!task?.assignee_ids?.length) {
    console.log("   ⚠️ No assignees for rework task");
    return;
  }

  for (const assigneeId of task.assignee_ids) {
    const agent = agents.get(assigneeId);
    if (!agent) continue;

    const testResults =
      task.test_results || "No specific test results recorded.";
    const message = `🔄 REWORK REQUIRED - Tests Failed

Your task failed testing and needs fixes:
\`\`\`
${testResults}
\`\`\`

Steps:
1. Read the test results above
2. Read the full task: \`mc task ${taskId}\`
3. Fix the issues identified
4. Set status back to 'review' when ready: \`mc task ${taskId} --status review\``;

    // Clear cooldown for this task/agent
    const key = `${taskId}:${assigneeId}`;
    triggerTimestamps.delete(key);

    const lockKey = agent.name.toLowerCase();
    if (!acquireSession(lockKey)) {
      queueTrigger(lockKey, () =>
        triggerSubscriber(agent.name, taskId, taskTitle, message),
      );
      continue;
    }

    const proc = spawn(
      "mc",
      [
        "ping",
        agent.name.toLowerCase(),
        "--task",
        taskId,
        "--message",
        message,
      ],
      { timeout: 180000 },
    );

    proc.on("close", () => {
      releaseSession(lockKey);
      console.log(`   ✅ ${agent.name} triggered for rework`);
    });

    proc.on("error", () => {
      releaseSession(lockKey);
    });
  }
}

// Trigger a subscriber to check on a task (not a direct @mention, just an update)
async function triggerSubscriber(
  agentName: string,
  taskId: string,
  taskTitle: string,
  reason: string,
) {
  const agentNameLower = agentName.toLowerCase();
  runningAgents.add(agentNameLower);

  // Send heartbeat
  const agentUuid = agentsByName.get(agentNameLower);
  if (agentUuid) {
    await supabase
      .from("agents")
      .update({ last_heartbeat: new Date().toISOString(), status: "active" })
      .eq("id", agentUuid);
  }

  const lockKey = agentNameLower;

  // Check if agent is already being triggered - queue if locked
  if (!acquireSession(lockKey)) {
    queueTrigger(lockKey, () =>
      triggerSubscriber(agentName, taskId, taskTitle, reason),
    );
    runningAgents.delete(agentNameLower);
    return;
  }

  // Don't clear session for regular triggers - agent should remember context
  // Session is only cleared in specific cases (blocked task response, reopened task)

  // Use mc ping with task ID - much simpler
  const proc = spawn(
    "mc",
    ["ping", agentNameLower, "--task", taskId, "--message", reason],
    { timeout: 180000 },
  );

  proc.on("error", (err) => {
    console.error(`   ❌ Failed to ping ${agentName}:`, err);
    runningAgents.delete(agentNameLower);
    releaseSession(lockKey);
  });

  proc.on("close", (code) => {
    runningAgents.delete(agentNameLower);
    releaseSession(lockKey);
    if (code === 0) {
      console.log(`   ✅ ${agentName} subscriber trigger completed`);
    } else {
      console.error(
        `   ❌ ${agentName} subscriber trigger failed (code ${code})`,
      );
    }
  });

  console.log(`   → ${agentName} notified of task update`);
}

async function handleMention(
  mentionedAgentIds: string[],
  taskId: string,
  taskTitle: string,
  messageContent: string,
) {
  // Check task status to customize the message
  const { data: task } = await supabase
    .from("tasks")
    .select("status, assignee_ids")
    .eq("id", taskId)
    .single();

  const isDoneTask = task?.status === "done";
  const isArchivedTask = task?.status === "archived";
  const isBlockedTask = task?.status === "blocked";

  // Skip mentions on done/archived tasks - no more work needed
  if (isDoneTask || isArchivedTask) {
    console.log(`   ⏭️ Skipping mentions on ${task?.status} task`);
    return;
  }

  for (const agentId of mentionedAgentIds) {
    const agent = agents.get(agentId);
    if (!agent) continue;

    const isAssignee = task?.assignee_ids?.includes(agentId);

    // Don't clear sessions - agents need context to avoid repeating old mistakes
    // Session clearing only happens for token limit recovery (automatic)

    // @mentions bypass cooldown - they're explicit requests for attention
    // Only check if agent is currently running (not cooldown)
    if (runningAgents.has(agent.name.toLowerCase())) {
      console.log(`   ⏳ ${agent.name} is currently busy, will be queued`);
    }

    // Still mark triggered to prevent rapid re-triggers
    markTriggered(taskId, agentId);

    // Send heartbeat - agent is active when mentioned
    await supabase
      .from("agents")
      .update({ last_heartbeat: new Date().toISOString(), status: "active" })
      .eq("id", agentId);

    console.log(`\n🔔 Triggering ${agent.name} for mention in: ${taskTitle}`);
    const agentNameLower = agent.name.toLowerCase();

    runningAgents.add(agentNameLower);

    // Use agent name as lock key
    const lockKey = agentNameLower;

    // Check if agent is already being triggered - queue if locked
    if (!acquireSession(lockKey)) {
      const capturedAgent = agent;
      queueTrigger(lockKey, async () => {
        await handleMention(
          [capturedAgent.id],
          taskId,
          taskTitle,
          messageContent,
        );
      });
      runningAgents.delete(agentNameLower);
      continue;
    }

    // Build context-aware message
    let pingMessage: string;
    if (isBlockedTask && isAssignee) {
      // Blocked task assignee got @mentioned - this is their awaited response!
      pingMessage = `🚨 BLOCKED TASK GOT A RESPONSE!

You set "${taskTitle}" to BLOCKED waiting for input. Someone responded:

"${messageContent.slice(0, 800)}"

**ACTION REQUIRED:**
1. Read their input above
2. Acknowledge their response
3. UNBLOCK the task: \`mc task ${taskId} --status in_progress\`
4. CONTINUE WORKING

Do NOT remain blocked - you have the input you were waiting for!`;
    } else if (isDoneTask) {
      pingMessage = `❓ You were @mentioned on a COMPLETED task: "${taskTitle}"

The message:
"${messageContent.slice(0, 500)}"

${
  isAssignee
    ? `As the assignee, decide:
1. **Just a question?** → Answer it directly
2. **Needs fixes/changes?** → Set status to 'in_progress', make changes, re-submit
3. **New requirements?** → Discuss scope with the requester

Read the full context first, then respond appropriately.`
    : `You were mentioned for input. Read and respond as needed.`
}`;
    } else {
      pingMessage = `You were @mentioned in "${taskTitle}". Check what they need and respond.`;
    }

    // Use mc ping with task ID - simpler and cleaner
    const pingProcess = spawn(
      "mc",
      ["ping", agentNameLower, "--task", taskId, "--message", pingMessage],
      { timeout: 180000 },
    );

    pingProcess.on("error", (err: Error) => {
      runningAgents.delete(agentNameLower);
      releaseSession(lockKey);
      console.error(`   ❌ Ping error for ${agent.name}:`, err.message);
    });

    pingProcess.on("close", () => {
      runningAgents.delete(agentNameLower);
      releaseSession(lockKey);
    });

    console.log(`   → Agent ${agent.name} triggered`);
  }
}

async function setupRealtimeListeners() {
  console.log("\n📡 Setting up realtime listeners...");

  supabase
    .channel("daemon-tasks")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "tasks" },
      async (payload) => {
        const task = payload.new as {
          id: string;
          title: string;
          description?: string;
          assignee_ids: string[];
          status: string;
          agent_creator_id?: string;
          source?: Record<string, string> | null;
        };

        // Auto-populate source if task created by any agent without source
        if (task.agent_creator_id && !task.source) {
          const creator = agents.get(task.agent_creator_id);
          if (creator) {
            // Read the creator agent's session to get delivery context
            const source = await getAgentDeliveryContext(creator.name);
            if (source) {
              console.log(
                `   📱 Auto-populating source: ${source.channel}:${source.chat_id}`,
              );
              await supabase.from("tasks").update({ source }).eq("id", task.id);
            }
          }
        }

        // === QUEUE TASK CREATED EVENT ===
        if (task.assignee_ids?.length > 0) {
          for (const assigneeId of task.assignee_ids) {
            await queueEvent({
              eventType: "task_assigned",
              taskId: task.id,
              targetAgentId: assigneeId,
              sourceAgentId: task.agent_creator_id || null,
              priority: 0,
              payload: {
                task_title: task.title,
                task_status: task.status,
                description: task.description?.slice(0, 300),
              },
            });
          }
        }

        // Trigger planning if task created in 'planning' status
        if (task.status === "planning") {
          console.log(`\n🎯 New task in planning: ${task.title}`);
          await triggerPlanning(task.id, task.title, task.description);
        }
        // Otherwise handle normal assignment
        else if (task.assignee_ids?.length > 0) {
          console.log(`\n📋 New task: ${task.title} (status: ${task.status})`);
          await handleTaskAssigned(
            task.id,
            task.assignee_ids,
            task.title,
            task.status,
            task.description,
            task.agent_creator_id,
          );
        }
      },
    )
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "tasks" },
      async (payload) => {
        const oldTask = payload.old as {
          assignee_ids?: string[];
          status?: string;
        };
        const newTask = payload.new as {
          id: string;
          title: string;
          description?: string;
          assignee_ids: string[];
          status: string;
          agent_creator_id?: string;
        };

        // === QUEUE STATUS CHANGE EVENT ===
        if (oldTask.status !== newTask.status) {
          const eventType =
            ["done", "review"].includes(oldTask.status || "") &&
            ["assigned", "in_progress"].includes(newTask.status)
              ? "task_reopened"
              : "task_status_change";

          for (const assigneeId of newTask.assignee_ids || []) {
            await queueEvent({
              eventType,
              taskId: newTask.id,
              targetAgentId: assigneeId,
              priority: eventType === "task_reopened" ? 1 : 2,
              payload: {
                task_title: newTask.title,
                old_status: oldTask.status,
                new_status: newTask.status,
              },
            });
          }
        }

        // Detect task REOPENING (from done/review back to assigned/in_progress)
        const wasCompleted = ["done", "review"].includes(oldTask.status || "");
        const isReopened = ["assigned", "in_progress"].includes(newTask.status);

        if (wasCompleted && isReopened) {
          console.log(
            `\n🔄 Task REOPENED: ${newTask.title} (${oldTask.status} → ${newTask.status})`,
          );
          await handleTaskReopened(
            newTask.id,
            newTask.title,
            newTask.assignee_ids,
            oldTask.status || "done",
          );
        }
        // Trigger if status changed TO 'assigned' (new assignment or rework)
        else if (
          oldTask.status !== "assigned" &&
          newTask.status === "assigned"
        ) {
          // If coming from 'testing', this is rework
          if (oldTask.status === "testing") {
            console.log(`\n🔄 Task rework: ${newTask.title}`);
            await triggerRework(newTask.id, newTask.title);
          } else {
            // Check for new assignees
            const oldAssignees = new Set(oldTask.assignee_ids || []);
            const newAssignees = newTask.assignee_ids || [];
            const addedAssignees = newAssignees.filter(
              (id) => !oldAssignees.has(id),
            );

            if (addedAssignees.length > 0) {
              console.log(`\n📋 Task assigned: ${newTask.title}`);
              await handleTaskAssigned(
                newTask.id,
                addedAssignees,
                newTask.title,
                newTask.status,
                newTask.description,
                newTask.agent_creator_id,
              );
            }
          }
        }

        // Trigger planning when status changes TO 'planning'
        if (oldTask.status !== "planning" && newTask.status === "planning") {
          console.log(`\n🎯 Task moved to planning: ${newTask.title}`);
          await triggerPlanning(newTask.id, newTask.title, newTask.description);
        }

        // Trigger Jarvis to notify source channel when task goes to 'review'
        if (oldTask.status !== "review" && newTask.status === "review") {
          console.log(`\n✅ Task ready for review: ${newTask.title}`);
          await triggerReviewNotification(newTask.id, newTask.title);
        }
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
      async (payload) => {
        const message = payload.new as {
          id: string;
          task_id: string;
          content: string;
          mentions: string[];
          from_agent_id: string | null;
        };

        // Deduplicate - skip if we already processed this message
        if (processedMessageIds.has(message.id)) {
          return;
        }
        processedMessageIds.add(message.id);

        // Limit memory usage by keeping only recent IDs (avoids race condition)
        if (processedMessageIds.size > MAX_PROCESSED_IDS) {
          const recentIds = Array.from(processedMessageIds).slice(-900);
          processedMessageIds.clear();
          recentIds.forEach((id) => processedMessageIds.add(id));
        }

        // === SUBSCRIPTION SYSTEM ===
        // 1. Subscribe the author to this task (if they're an agent)
        if (message.from_agent_id) {
          await subscribeToTask(message.task_id, message.from_agent_id);
        }

        // 2. Subscribe any mentioned agents to this task
        if (message.mentions?.length > 0) {
          for (const mentionId of message.mentions) {
            if (mentionId !== message.from_agent_id) {
              await subscribeToTask(message.task_id, mentionId);
            }
          }
        }

        // 3. Queue event for Heimdall + notify subscribers (parallel operation)
        const subscribers = await getTaskSubscribers(
          message.task_id,
          message.from_agent_id || undefined,
        );
        if (subscribers.length > 0) {
          const { data: task } = await supabase
            .from("tasks")
            .select("title, status, assignee_ids")
            .eq("id", message.task_id)
            .single();

          const authorAgent = message.from_agent_id
            ? agents.get(message.from_agent_id)
            : null;
          const authorName = authorAgent?.name || "The user";
          const isUserMessage = !message.from_agent_id;

          // === QUEUE EVENT FOR HEIMDALL ===
          const eventType = isUserMessage
            ? task?.status === "done"
              ? "user_followup"
              : task?.status === "blocked"
                ? "blocked_response"
                : "message"
            : "message";

          await queueEvent({
            eventType,
            taskId: message.task_id,
            sourceAgentId: message.from_agent_id,
            messageId: message.id,
            priority: isUserMessage ? 1 : 2,
            payload: {
              content: message.content?.slice(0, 500),
              author: authorName,
              task_status: task?.status,
              task_title: task?.title,
              subscriber_count: subscribers.length,
            },
          });

          // Determine if we should notify
          // - Active tasks: always notify
          // - Done/archived tasks: only notify if it's a USER message (follow-up question)
          const isActiveTask =
            task && !["done", "archived"].includes(task.status);
          const isUserFollowUpOnDone = task?.status === "done" && isUserMessage;

          if (task && (isActiveTask || isUserFollowUpOnDone)) {
            // Get subscriber names for logging
            const subscriberNames = subscribers
              .map((uuid) => agents.get(uuid)?.name || uuid)
              .join(", ");

            if (isUserFollowUpOnDone) {
              console.log(`\n❓ Follow-up on DONE task: "${task.title}"`);
            } else {
              console.log(
                `\n📢 New message in "${task.title}" from ${authorName}`,
              );
            }
            console.log(`   Notifying subscribers: ${subscriberNames}`);

            // Build set of mentioned agents - they'll get mention triggers instead
            const mentionedAgents = new Set(message.mentions || []);

            for (const agentUuid of subscribers) {
              const agent = agents.get(agentUuid);
              if (!agent) continue;

              // Skip if this agent was @mentioned - they'll get a mention trigger
              if (mentionedAgents.has(agentUuid)) {
                console.log(`   ⏭️ Skipping ${agent.name} (was @mentioned)`);
                continue;
              }

              // For done task follow-ups, only notify assignees
              if (isUserFollowUpOnDone) {
                const isAssignee = task.assignee_ids?.includes(agentUuid);
                if (!isAssignee) {
                  continue; // Skip non-assignees for done task follow-ups
                }
              }

              // Clear cooldown for user follow-ups on done tasks
              if (isUserFollowUpOnDone) {
                const key = `${message.task_id}:${agentUuid}`;
                triggerTimestamps.delete(key);
              }

              if (shouldTrigger(message.task_id, agentUuid)) {
                markTriggered(message.task_id, agentUuid);
                console.log(`   🔔 Triggering ${agent.name} for task update`);

                // Build context-aware reason message
                let reason = `New message from ${authorName}.`;

                if (isUserFollowUpOnDone) {
                  // Special handling for follow-up on completed task
                  reason = `❓ FOLLOW-UP on completed task!

The user posted a message on this DONE task:
"${message.content.slice(0, 500)}"

This could be:
1. A question needing clarification → Just answer it
2. A request for changes → Update your work and re-submit
3. Additional context → Acknowledge and incorporate if needed

Read the message, DECIDE what's needed, and respond appropriately.
If changes are needed, set status to 'in_progress' first.`;
                } else if (task.status === "review") {
                  reason = `${authorName} has completed their work and set the task to REVIEW. As a subscriber, please:
1. Read the deliverable/summary
2. Post your feedback or approval (e.g., "@${authorName} Great work! Approved.")
3. If you're the task creator/requester, you can mark it as done`;
                } else if (task.status === "blocked") {
                  // If task is blocked and this agent is the assignee, they should continue
                  const isAssignee = task.assignee_ids?.includes(agentUuid);
                  if (isAssignee) {
                    // Don't clear session - agent needs context to avoid repeating old mistakes
                    // The trigger message includes the new content, so agent will see it

                    // Clear cooldown - this is an important response they need to see
                    const key = `${message.task_id}:${agentUuid}`;
                    triggerTimestamps.delete(key);

                    reason = `🚨 BLOCKED TASK GOT A RESPONSE!

You set this task to BLOCKED waiting for input. ${authorName} has now responded!

**THEIR RESPONSE:**
"${message.content.slice(0, 800)}"

**ACTION REQUIRED:**
1. Read their input above (and full context with \`mc messages --task ${message.task_id}\`)
2. Acknowledge their input
3. UNBLOCK the task: \`mc task ${message.task_id} --status in_progress\`
4. CONTINUE WORKING on the task

Do NOT remain blocked - you have the input you were waiting for!`;
                  } else {
                    reason = `${authorName} posted on a blocked task. Check if you can help unblock it.`;
                  }
                } else if (task.status === "in_progress") {
                  reason = `${authorName} posted an update. Check if you need to respond or collaborate.`;
                } else {
                  reason = `New message from ${authorName}. Check if you need to respond or take action.`;
                }

                await triggerSubscriber(
                  agent.name,
                  message.task_id,
                  task.title,
                  reason,
                );
              }
            }
          }
        }

        // === CHECK FOR REOPENED TASK FOLLOW-UP ===
        // If this message is for a recently reopened task, enhance the trigger
        const reopenedTaskMessage = checkReopenedTaskMessage(
          message.task_id,
          message.content,
        );

        if (reopenedTaskMessage) {
          console.log(`\n🔄 Follow-up message for reopened task!`);

          // Get the task to find assignees
          const { data: task } = await supabase
            .from("tasks")
            .select("title, assignee_ids")
            .eq("id", message.task_id)
            .single();

          if (task?.assignee_ids?.length > 0) {
            for (const assigneeId of task.assignee_ids) {
              const agent = agents.get(assigneeId);
              if (!agent) continue;

              // Clear cooldown so they definitely get triggered
              const key = `${message.task_id}:${assigneeId}`;
              triggerTimestamps.delete(key);

              const lockKey = agent.name.toLowerCase();
              if (!acquireSession(lockKey)) {
                queueTrigger(lockKey, () =>
                  triggerSubscriber(
                    agent.name,
                    message.task_id,
                    task.title,
                    reopenedTaskMessage,
                  ),
                );
                continue;
              }

              const proc = spawn(
                "mc",
                [
                  "ping",
                  agent.name.toLowerCase(),
                  "--task",
                  message.task_id,
                  "--message",
                  reopenedTaskMessage,
                ],
                { timeout: 180000 },
              );

              proc.on("close", () => {
                releaseSession(lockKey);
                console.log(
                  `   ✅ ${agent.name} triggered for reopened task follow-up`,
                );
              });

              proc.on("error", () => {
                releaseSession(lockKey);
              });
            }
          }
        }

        // === DIRECT @MENTION HANDLING ===
        // Trigger for all mentions (except self-mentions)
        // Note: @mentioned agents are SKIPPED from subscriber triggers above,
        // so they MUST be triggered here via the mention handler
        if (message.mentions?.length > 0) {
          // Filter out self-mentions only
          const filteredMentions = message.mentions.filter(
            (mentionId) => mentionId !== message.from_agent_id,
          );

          if (filteredMentions.length === 0) {
            // Self-mention only
            return;
          }

          const { data: task } = await supabase
            .from("tasks")
            .select("title, status")
            .eq("id", message.task_id)
            .single();

          // === QUEUE MENTION EVENTS FOR HEIMDALL ===
          for (const mentionId of filteredMentions) {
            await queueEvent({
              eventType: "mention",
              taskId: message.task_id,
              targetAgentId: mentionId,
              sourceAgentId: message.from_agent_id,
              messageId: message.id,
              priority: 0, // Mentions are P0 - immediate
              payload: {
                content: message.content?.slice(0, 500),
                task_title: task?.title,
                task_status: task?.status,
              },
            });
          }

          console.log(`\n💬 Mention in: ${task?.title || "task"}`);
          await handleMention(
            filteredMentions,
            message.task_id,
            task?.title || "task",
            message.content,
          );
        }
      },
    )
    .subscribe((status) => {
      console.log(`   Messages: ${status}`);
    });
}

// Cleanup old trigger records to prevent memory leaks
function startCleanup() {
  cleanupInterval = setInterval(() => {
    const now = Date.now();
    const cutoff = now - TRIGGER_COOLDOWN * 2; // Keep for 2x cooldown period
    let cleaned = 0;

    for (const [key, timestamp] of triggerTimestamps.entries()) {
      if (timestamp < cutoff) {
        triggerTimestamps.delete(key);
        cleaned++;

        // Also clean corresponding triggeredTasks entry
        const [taskId, agentId] = key.split(":");
        const taskSet = triggeredTasks.get(taskId);
        if (taskSet) {
          taskSet.delete(agentId);
          if (taskSet.size === 0) {
            triggeredTasks.delete(taskId);
          }
        }
      }
    }

    if (cleaned > 0) {
      console.log(
        `🧹 Cleaned ${cleaned} stale trigger record(s), ${triggerTimestamps.size} remaining`,
      );
    }

    // Also cleanup subscriptions for completed tasks
    cleanupCompletedTaskSubscriptions();
  }, CLEANUP_INTERVAL);
}

// Auto-update agent status based on heartbeat
const HEARTBEAT_TIMEOUT = 20 * 60 * 1000; // 20 minutes
const STATUS_CHECK_INTERVAL = 5 * 60 * 1000; // Check every 5 minutes

async function updateAgentStatuses() {
  try {
    const now = new Date();
    const threshold = new Date(now.getTime() - HEARTBEAT_TIMEOUT);

    // Set agents with old heartbeat to 'idle'
    const { data: staleAgents } = await supabase
      .from("agents")
      .update({ status: "idle" })
      .eq("status", "active")
      .lt("last_heartbeat", threshold.toISOString())
      .select("name");

    if (staleAgents && staleAgents.length > 0) {
      console.log(
        `\n⏰ Status update: ${staleAgents.map((a) => a.name).join(", ")} → idle (no heartbeat)`,
      );
    }

    // Set agents with recent heartbeat to 'active' (if they were idle)
    const { data: activeAgents } = await supabase
      .from("agents")
      .update({ status: "active" })
      .eq("status", "idle")
      .gte("last_heartbeat", threshold.toISOString())
      .select("name");

    if (activeAgents && activeAgents.length > 0) {
      console.log(
        `\n💚 Status update: ${activeAgents.map((a) => a.name).join(", ")} → active (heartbeat received)`,
      );
    }
  } catch (error) {
    console.error("Failed to update agent statuses:", error);
  }
}

function startStatusMonitor() {
  // Run immediately
  updateAgentStatuses();
  // Then run periodically
  statusInterval = setInterval(updateAgentStatuses, STATUS_CHECK_INTERVAL);
}

// Auto-scan and register new documents
const DOCUMENT_SCAN_INTERVAL = 10 * 60 * 1000; // 10 minutes
const AGENTS_DIR = path.join(process.cwd(), "agents");

async function scanAndRegisterDocuments() {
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

          // Check if already registered
          const { data: existing } = await supabase
            .from("documents")
            .select("id")
            .eq("agent_id", agentId)
            .eq("file_path", filePath)
            .single();

          if (!existing) {
            // Auto-register new document
            const fullPath = path.join(dirPath, file);
            const stats = fs.statSync(fullPath);
            const content = fs.readFileSync(fullPath, "utf-8");
            const summary =
              content.length > 500
                ? content.substring(0, 500) + "..."
                : content;

            // Generate title from filename
            const title = file
              .replace(/\.md$/, "")
              .replace(/[-_]/g, " ")
              .replace(/\b\w/g, (c) => c.toUpperCase());

            const docType = dir === "research" ? "research" : "deliverable";

            // Try to find the agent's most recent active task to link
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
              console.log(
                `   → Linked to task: ${activeTask.title.substring(0, 40)}...`,
              );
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

function startDocumentScanner() {
  // Run after a short delay (let agents map load first)
  setTimeout(() => {
    scanAndRegisterDocuments();
    // Then run periodically
    documentInterval = setInterval(
      scanAndRegisterDocuments,
      DOCUMENT_SCAN_INTERVAL,
    );
  }, 5000);
}

// Jarvis heartbeat - periodically check on active tasks
async function jarvisHeartbeat() {
  console.log(`\n💓 Jarvis heartbeat - checking active tasks...`);

  try {
    // Quick check if there are any active tasks
    const { count, error } = await supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .not("status", "in", '("done","archived")');

    if (error) {
      console.error("   ❌ Failed to check tasks:", error.message);
      return;
    }

    if (!count || count === 0) {
      console.log("   ✅ No active tasks to check");
      return;
    }

    console.log(`   📋 ${count} active task(s) - triggering Jarvis to review`);

    // Check cooldown - don't spam Jarvis
    const jarvisId = agentsByName.get("jarvis");
    if (!jarvisId) {
      console.log("   ⚠️ Jarvis not found in agents");
      return;
    }

    // Use a special heartbeat task ID for cooldown tracking
    const heartbeatKey = "heartbeat-check";
    if (!shouldTrigger(heartbeatKey, jarvisId)) {
      console.log("   ⏭️ Jarvis heartbeat on cooldown, skipping");
      return;
    }
    markTriggered(heartbeatKey, jarvisId);

    const lockKey = "jarvis";

    // Check if Jarvis is already being triggered
    if (!acquireSession(lockKey)) {
      console.log(`   ⏭️ Jarvis already running, skipping heartbeat`);
      return;
    }

    // Build a detailed scrum master prompt for Jarvis
    const scrumMasterPrompt = `🎯 SCRUM MASTER HEARTBEAT

You are the team lead. Time for your regular check-in!

**YOUR DUTIES:**

1. **Check ALL active tasks:**
   \`mc tasks --active\`

2. **For each BLOCKED task:**
   - Read the messages: \`mc messages --task <id>\`
   - Identify what's blocking it
   - @mention the right person to help unblock
   - Or provide clarification yourself

3. **For each IN_PROGRESS task with no recent activity:**
   - Check if the assignee needs help
   - Ping them: \`mc ping <agent> --task <id> --message "Status update?"\`

4. **For ASSIGNED tasks sitting too long:**
   - Remind the assignee to start working
   - Or reassign if they're overloaded

5. **Look for collaboration opportunities:**
   - Can Vision's data help Quill's writing?
   - Does Fury need to review Shuri's code?
   - Should Friday research something for an ongoing task?

**LEADERSHIP ACTIONS:**
- Unblock stuck agents with guidance
- Connect teammates who should collaborate  
- Escalate if something needs human attention
- Keep the team moving forward!

Do NOT just report status - TAKE ACTION to help the team.`;

    // Use mc ping for heartbeat with detailed instructions
    const proc = spawn(
      "mc",
      ["ping", "jarvis", "--message", scrumMasterPrompt],
      { timeout: 300000 }, // 5 min timeout for thorough review
    );

    proc.on("error", (err: Error) => {
      releaseSession(lockKey);
      console.error(`   ❌ Jarvis heartbeat error:`, err.message);
    });

    proc.on("close", (code: number) => {
      releaseSession(lockKey);
      if (code !== 0) {
        console.error(`   ❌ Jarvis heartbeat failed (code ${code})`);
      } else {
        console.log(`   ✅ Jarvis triggered for heartbeat check`);
      }
    });
  } catch (error) {
    console.error("   ❌ Jarvis heartbeat failed:", error);
  }
}

function startJarvisHeartbeat() {
  // Skip if heartbeat is disabled
  if (JARVIS_HEARTBEAT_INTERVAL <= 0) {
    console.log(
      "💓 Jarvis heartbeat disabled (prioritizing Telegram responsiveness)",
    );
    return;
  }

  const intervalMins = Math.round(JARVIS_HEARTBEAT_INTERVAL / 60000);
  console.log(
    `💓 Jarvis scrum master heartbeat enabled (every ${intervalMins} min)`,
  );

  // Run after initial delay
  setTimeout(() => {
    jarvisHeartbeat();
    // Then run periodically
    jarvisHeartbeatInterval = setInterval(
      jarvisHeartbeat,
      JARVIS_HEARTBEAT_INTERVAL,
    );
  }, 60000); // Wait 1 minute before first check
}

// Clean up stale OpenClaw session locks on startup only
// We only clean locks at startup because during runtime, locks may be held
// by legitimately running agents (tasks can take 2-3+ minutes)
function cleanupStaleLocks() {
  const openclawDir = path.join(
    process.env.HOME || "/home/ubuntu",
    ".openclaw",
    "agents",
  );
  if (!fs.existsSync(openclawDir)) return;

  let cleaned = 0;
  const agentDirs = fs.readdirSync(openclawDir);
  for (const agentDir of agentDirs) {
    const sessionsDir = path.join(openclawDir, agentDir, "sessions");
    if (!fs.existsSync(sessionsDir)) continue;

    const lockFiles = fs
      .readdirSync(sessionsDir)
      .filter((f) => f.endsWith(".lock"));
    for (const lockFile of lockFiles) {
      try {
        fs.unlinkSync(path.join(sessionsDir, lockFile));
        cleaned++;
      } catch {
        // File might have been deleted already
      }
    }
  }

  if (cleaned > 0) {
    console.log(`🧹 Cleaned ${cleaned} stale session lock(s)`);
  }
}

async function main() {
  console.log("🚀 Agent Daemon starting...");
  console.log(`   Supabase: ${SUPABASE_URL}`);
  console.log(`   Mode: Direct agent trigger (with loop prevention)`);
  console.log(`   Cooldown: ${TRIGGER_COOLDOWN / 1000}s per task/agent`);

  // Clean up any stale locks from previous runs
  cleanupStaleLocks();

  await loadAgents();
  await setupRealtimeListeners();
  startCleanup();
  startStatusMonitor();
  startDocumentScanner();
  startJarvisHeartbeat();

  console.log("\n✅ Watching for task assignments...\n");
}

process.on("SIGINT", () => {
  console.log("\n🛑 Shutting down...");

  // Clean up intervals to prevent resource leaks
  if (cleanupInterval) clearInterval(cleanupInterval);
  if (statusInterval) clearInterval(statusInterval);
  if (documentInterval) clearInterval(documentInterval);
  if (jarvisHeartbeatInterval) clearInterval(jarvisHeartbeatInterval);

  process.exit(0);
});

main().catch(console.error);
