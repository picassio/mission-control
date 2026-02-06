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
import { exec, spawn } from "child_process";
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

// Jarvis heartbeat interval - DISABLED to prevent blocking Telegram messages
// The Jarvis main session is shared with Telegram, so daemon triggers compete
// with user messages. Disabling heartbeat prioritizes Telegram responsiveness.
// Set to 0 to disable, or a positive value (ms) to enable
const JARVIS_HEARTBEAT_INTERVAL = 0; // Disabled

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
mc message --task ${taskId} --content '[Natural acknowledgment based on context - e.g. "Picking this back up!", "Saw your feedback, incorporating now", "Answering your question..."]' --agent ${agentId}
\`\`\`

═══════════════════════════════════════════════════════════
STEP 3: ANALYZE & CONSIDER COLLABORATION
═══════════════════════════════════════════════════════════
Task: ${desc}

**First, understand the task and check your team:**
\`\`\`
mc agents --verbose
\`\`\`

**Check the output and ask yourself:**
- Does this task touch areas outside my expertise?
- Would any teammate's specialty strengthen this work?
- Is there ambiguity that another perspective could clarify?

**Use the output to find the RIGHT collaborator - don't just guess!**

**If YES to any — ask for input before doing the work:**
\`\`\`
mc message --task ${taskId} --content 'Looking at this task. A few questions before I dive in:

@AgentName - [Specific question about their domain]
@AnotherAgent - [Specific question about their expertise]

Want to make sure I cover the right angles.' --agent ${agentId}
\`\`\`

Then set status to blocked and wait:
\`\`\`
mc task ${taskId} --status blocked --agent ${agentId}
\`\`\`

**You'll be triggered again when they respond.** Read their input and incorporate it.

**If NO — the task is straightforward and within your expertise:**
- Proceed directly to STEP 3
- You can still @mention teammates later if questions arise

═══════════════════════════════════════════════════════════
STEP 4: DO THE WORK
═══════════════════════════════════════════════════════════

Do your research/work. If you asked for collaboration:
- Read responses: \`mc messages --task ${taskId}\`
- Build on their suggestions ("As @Agent suggested...")
- Address their concerns ("Regarding @Agent's point...")

If questions arise mid-work, ask and wait:
\`\`\`
mc message --task ${taskId} --content '@Agent - Quick question: [your question]' --agent ${agentId}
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

Post a brief summary and @mention ${creatorMention}:
\`\`\`
mc message --task ${taskId} --content '## Summary

[Brief summary of what you did and key findings]

Deliverable: deliverables/my-report.md

${creatorMention} - Ready for your review!' --agent ${agentId}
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
- Do NOT @mention yourself (you are ${agentId})
- Use single quotes: \`'Price is $100'\`
- Register documents: \`mc doc register --task ${taskId}\`

START NOW by reading the task and messages.`;

    // Use gateway (not --local) for better reliability
    // Use spawn with proper argument handling to avoid shell escaping issues

    // Use task-specific session ID to avoid lock conflicts between concurrent triggers
    const sessionId = `task-${taskId}-${agentId}`;

    // Check if session is already in use - queue if locked
    if (!acquireSession(sessionId)) {
      queueTrigger(sessionId, () =>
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
      [
        "agent",
        "--agent",
        agentId,
        "--session-id",
        sessionId,
        "--message",
        message,
      ],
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
      releaseSession(sessionId);
      console.error(`   ❌ Process spawn error for ${agentName}:`, err.message);
    });

    agentProcess.on("close", (code: number) => {
      // Remove from running set when done
      runningAgents.delete(agentId);
      releaseSession(sessionId);

      if (code !== 0) {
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

  const sessionId = `planning-${taskId}-jarvis`;

  // Check if session is already in use - queue if locked
  if (!acquireSession(sessionId)) {
    queueTrigger(sessionId, () =>
      triggerPlanning(taskId, taskTitle, taskDescription),
    );
    runningAgents.delete("jarvis");
    return;
  }

  const planningProcess = spawn(
    "openclaw",
    [
      "agent",
      "--agent",
      "jarvis",
      "--session-id",
      sessionId,
      "--message",
      planningMessage,
    ],
    {
      timeout: 180000,
    },
  );

  planningProcess.on("error", (err: Error) => {
    runningAgents.delete("jarvis");
    releaseSession(sessionId);
    console.error(`   ❌ Planning process error:`, err.message);
  });

  planningProcess.on("close", (code: number) => {
    runningAgents.delete("jarvis");
    releaseSession(sessionId);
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

  // Use persistent session per task so Jarvis has context
  const sessionId = `task-${taskId}-jarvis`;

  // Check if session is already in use - queue if locked
  if (!acquireSession(sessionId)) {
    queueTrigger(sessionId, () => triggerReviewNotification(taskId, taskTitle));
    runningAgents.delete("jarvis");
    return;
  }

  const notifyProcess = spawn(
    "openclaw",
    [
      "agent",
      "--agent",
      "jarvis",
      "--session-id",
      sessionId,
      "--message",
      notifyMessage,
    ],
    { timeout: 120000 },
  );

  notifyProcess.on("error", (err: Error) => {
    runningAgents.delete("jarvis");
    releaseSession(sessionId);
    console.error(`   ❌ Review notification error:`, err.message);
  });

  notifyProcess.on("close", (code: number) => {
    runningAgents.delete("jarvis");
    releaseSession(sessionId);
    if (code !== 0) {
      console.error(`   ❌ Review notification failed (code ${code})`);
    } else {
      console.log(`   ✅ Jarvis triggered to notify source channel`);
    }
  });

  console.log(`   → Jarvis triggered for review notification`);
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

  const message = `📢 Task update: "${taskTitle}"
**Task ID: ${taskId}**

⚠️ **IMPORTANT: This is a NEW task notification. Ignore any previous task context from this session.**

${reason}

**Read THIS task's messages FIRST:**
\`\`\`
mc task ${taskId}
mc messages --task ${taskId}
\`\`\`

⚠️ **STOP AND READ before doing anything!**
- If you ALREADY completed this task → Just acknowledge ("Task already done!")
- If someone praised your work → Say thanks, nothing more needed
- If task is in "review" and YOUR work was approved → You're done, no action needed

**Check the conversation before acting:**
- Did YOU already complete this work? → Don't redo it!
- Is another agent already handling this? → Let them do it
- Is someone thanking you? → Just acknowledge, don't restart work
- Is the original author better suited? → Defer to them

**Based on the LATEST message:**
- If it's a question to YOU → Answer it
- If it's a request and you're the right person → Do the work
- If it's a request but someone else is better suited → Ask them and WAIT
- If someone asked YOU a question → Answer it, then WAIT for their response
- If you need clarification → Ask and WAIT
- If someone announced their plan → Provide input/suggestions BEFORE they start!

**EXPLICIT HANDOFF:**
- If you're about to start work → Announce your plan first, ask for input, WAIT
- If someone announced their plan → Give your input NOW (they're waiting for you!)
- Only start working AFTER acknowledgment or no objections

**WAIT means:** Post your message, then STOP. Don't continue working.
You'll be triggered again when they respond. Read the new messages and continue.

Collaborate, don't compete. Handoff before starting.`;

  // Use persistent session per task/agent so they have context
  const sessionId = `task-${taskId}-${agentNameLower}`;

  // Check if session is already in use - queue if locked
  if (!acquireSession(sessionId)) {
    queueTrigger(sessionId, () =>
      triggerSubscriber(agentName, taskId, taskTitle, reason),
    );
    runningAgents.delete(agentNameLower);
    return;
  }

  const args = [
    "agent",
    "--agent",
    agentNameLower,
    "--message",
    message,
    "--session-id",
    sessionId,
  ];

  console.log(`   📝 Spawning with session: ${sessionId}`);

  const proc = spawn("openclaw", args, {
    env: { ...process.env },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stderrData = "";
  proc.stderr?.on("data", (data) => {
    stderrData += data.toString();
  });

  proc.on("error", (err) => {
    console.error(`   ❌ Failed to spawn openclaw for ${agentName}:`, err);
    runningAgents.delete(agentNameLower);
    releaseSession(sessionId);
  });

  let stdoutData = "";
  proc.stdout?.on("data", (data) => {
    stdoutData += data.toString();
  });

  proc.on("close", (code) => {
    runningAgents.delete(agentNameLower);
    releaseSession(sessionId);
    if (code === 0) {
      console.log(`   ✅ ${agentName} subscriber trigger completed`);
    } else if (code === 1 && stdoutData.length > 100) {
      // Exit code 1 with output = likely shell quoting issue, main work done
      console.log(
        `   ⚠️  ${agentName} subscriber trigger finished with warnings`,
      );
    } else {
      console.error(
        `   ❌ ${agentName} subscriber trigger failed (code ${code})`,
      );
      if (stderrData) {
        console.error(`      stderr: ${stderrData.slice(0, 200)}`);
      }
    }
  });

  console.log(`   → ${agentName} notified of task update`);
}

async function handleMention(
  mentionedAgentIds: string[],
  taskId: string,
  taskTitle: string,
  _content: string,
) {
  for (const agentId of mentionedAgentIds) {
    const agent = agents.get(agentId);
    if (!agent) continue;

    if (!shouldTrigger(taskId, agentId)) {
      continue;
    }

    markTriggered(taskId, agentId);

    // Send heartbeat - agent is active when mentioned
    await supabase
      .from("agents")
      .update({ last_heartbeat: new Date().toISOString(), status: "active" })
      .eq("id", agentId);

    console.log(`\n🔔 Triggering ${agent.name} for mention in: ${taskTitle}`);
    const agentNameLower = agent.name.toLowerCase();

    // Jarvis is handled the same as other agents now - no special Telegram notification
    // He participates in task discussions via the standard mention handling below

    // For other agents, give detailed instructions
    const message = `You were @mentioned in task "${taskTitle}".
**Task ID: ${taskId}**

⚠️ **IMPORTANT: This is about THIS specific task. Ignore any previous task context from this session.**

⚡ **FIRST: Acknowledge naturally (in YOUR voice, not robotic!):**
\`\`\`
mc message --task ${taskId} --content '[Brief, natural response in your personality - e.g. "On it!", "Let me take a look...", "Interesting, checking..."]' --agent ${agentNameLower}
\`\`\`

Now proceed:

STEP 1: Read THIS task's context
\`\`\`
mc messages --task ${taskId}
\`\`\`

STEP 2: Respond with your perspective
\`\`\`
mc message --task ${taskId} --content '[Answer their question, share your expertise, give your opinion]' --agent ${agentNameLower}
\`\`\`

Remember:
- You were tagged because they VALUE your input
- Answer their specific question
- Share your reasoning ("I think X because Y")
- Ask follow-up questions if needed
- If you need time, say so: "Good question, let me research this..."

The task stays active until the discussion is complete. Engage!`;

    runningAgents.add(agentNameLower);

    // Use task-specific session ID to avoid lock conflicts
    const mentionSessionId = `task-${taskId}-${agentNameLower}`;

    // Check if session is already in use - queue if locked
    if (!acquireSession(mentionSessionId)) {
      // Capture variables for the queued callback
      const capturedAgent = agent;
      const capturedTaskId = taskId;
      const capturedMessage = message;
      queueTrigger(mentionSessionId, async () => {
        // Re-trigger this specific mention
        await handleMention(
          capturedTaskId,
          capturedMessage,
          capturedAgent.name,
          [capturedAgent.id],
        );
      });
      runningAgents.delete(agentNameLower);
      continue;
    }

    console.log(`   📝 Spawning with session: ${mentionSessionId}`);

    const agentProcess = spawn(
      "openclaw",
      [
        "agent",
        "--agent",
        agentNameLower,
        "--session-id",
        mentionSessionId,
        "--message",
        message,
      ],
      {
        timeout: 120000,
      },
    );

    agentProcess.on("error", (err: Error) => {
      runningAgents.delete(agentNameLower);
      releaseSession(mentionSessionId);
      console.error(`   ❌ Process error for ${agent.name}:`, err.message);
    });

    agentProcess.on("close", () => {
      runningAgents.delete(agentNameLower);
      releaseSession(mentionSessionId);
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

        // Trigger if status changed TO 'assigned' (new assignment or rework)
        if (oldTask.status !== "assigned" && newTask.status === "assigned") {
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

        // 3. Notify all OTHER subscribers that there's a new message
        const subscribers = await getTaskSubscribers(
          message.task_id,
          message.from_agent_id || undefined,
        );
        if (subscribers.length > 0) {
          const { data: task } = await supabase
            .from("tasks")
            .select("title, status")
            .eq("id", message.task_id)
            .single();

          // Only notify if task is still active (not done/archived)
          if (task && !["done", "archived"].includes(task.status)) {
            const authorAgent = message.from_agent_id
              ? agents.get(message.from_agent_id)
              : null;
            const authorName = authorAgent?.name || "Someone";

            // Get subscriber names for logging
            const subscriberNames = subscribers
              .map((uuid) => agents.get(uuid)?.name || uuid)
              .join(", ");
            console.log(
              `\n📢 New message in "${task.title}" from ${authorName}`,
            );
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

              if (shouldTrigger(message.task_id, agentUuid)) {
                markTriggered(message.task_id, agentUuid);
                console.log(`   🔔 Triggering ${agent.name} for task update`);

                // Build context-aware reason message
                let reason = `New message from ${authorName}.`;
                if (task.status === "review") {
                  reason = `${authorName} has completed their work and set the task to REVIEW. As a subscriber, please:
1. Read the deliverable/summary
2. Post your feedback or approval (e.g., "@${authorName} Great work! Approved.")
3. If you're the task creator/requester, you can mark it as done`;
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
            .select("title")
            .eq("id", message.task_id)
            .single();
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

    // Simple message telling Jarvis to check tasks using mc commands
    const message = `HEARTBEAT: Time to check on the team!

Use these commands to see what needs attention:

\`\`\`bash
# See all active tasks
mc tasks --active

# Check blocked tasks specifically
mc tasks --blocked

# Check tasks by status
mc tasks --status in_progress
mc tasks --status inbox
\`\`\`

For each task that needs help:
\`\`\`bash
# Read the task context
mc messages --task <id>

# Offer help or check in
mc message --task <id> --content '@AgentName how is this going? Need any help?' --agent jarvis

# Ping an agent directly
mc ping <agent> --message 'Checking in on task X'
\`\`\`

Review active tasks and help anyone who seems stuck!`;

    // Trigger Jarvis
    // Use persistent heartbeat session so Jarvis has context across heartbeats
    const sessionId = "jarvis-heartbeat";

    // Check if session is already in use
    if (!acquireSession(sessionId)) {
      console.log(`   ⏭️ Heartbeat session locked, skipping`);
      return;
    }

    const jarvisProcess = spawn(
      "openclaw",
      [
        "agent",
        "--agent",
        "jarvis",
        "--session-id",
        sessionId,
        "--message",
        message,
      ],
      { timeout: 180000 },
    );

    jarvisProcess.on("error", (err: Error) => {
      releaseSession(sessionId);
      console.error(`   ❌ Jarvis heartbeat error:`, err.message);
    });

    jarvisProcess.on("close", (code: number) => {
      releaseSession(sessionId);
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
