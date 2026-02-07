/**
 * Event handlers for realtime database changes.
 *
 * Hybrid routing architecture:
 * - DAEMON (instant): assignments, subscribers, status→Telegram
 * - HEIMDALL (batched, 30s): mentions, user_followup, blocked_response,
 *     task_reopened, done_task_followup
 * - JARVIS (independent, 15min): scrum master heartbeat
 *
 * Mentions route through Heimdall for batch consolidation: when 3 helpers
 * all @mention the same agent, Heimdall sends ONE ping instead of 3.
 */

import * as fs from "fs";
import * as path from "path";
import {
  supabase,
  agents,
  getAgentName,
  subscribeToTask,
  getTaskSubscribers,
} from "./db";
import {
  shouldTrigger,
  markTriggered,
  clearCooldown,
  isMessageProcessed,
} from "./sessions";
import { queueEvent } from "./events";
import { pingAgent, spawnAgent } from "./spawner";
import * as tmpl from "./templates";
import { JARVIS_TIMEOUT } from "./config";

// ── Task Created ────────────────────────────────────────

export async function handleTaskCreated(task: {
  id: string;
  title: string;
  description?: string;
  assignee_ids: string[];
  status: string;
  agent_creator_id?: string;
  source?: Record<string, string> | null;
}): Promise<void> {
  // Auto-populate source from agent's delivery context
  if (task.agent_creator_id && !task.source) {
    const creator = agents.get(task.agent_creator_id);
    if (creator) {
      const source = await getAgentDeliveryContext(creator.name);
      if (source) {
        console.log(
          `   📱 Auto-populating source: ${source.channel}:${source.chat_id}`,
        );
        await supabase.from("tasks").update({ source }).eq("id", task.id);
      }
    }
  }

  // Planning flow
  if (task.status === "planning") {
    console.log(`\n🎯 New task in planning: ${task.title}`);
    await triggerPlanning(task.id, task.title, task.description);
    return;
  }

  // Normal assignment flow
  if (task.assignee_ids?.length > 0) {
    console.log(`\n📋 New task: ${task.title} (status: ${task.status})`);
    await handleAssignment(
      task.id,
      task.assignee_ids,
      task.title,
      task.status,
      task.description,
      task.agent_creator_id,
    );
  }
}

// ── Task Updated ────────────────────────────────────────

export async function handleTaskUpdated(
  oldTask: { assignee_ids?: string[]; status?: string },
  newTask: {
    id: string;
    title: string;
    description?: string;
    assignee_ids: string[];
    status: string;
    agent_creator_id?: string;
  },
): Promise<void> {
  // Queue event for Heimdall ONLY for task reopening (needs intelligence)
  // Regular status changes are handled directly by daemon (notifySourceChannel, etc.)
  if (oldTask.status !== newTask.status) {
    const wasCompleted = ["done", "review"].includes(oldTask.status || "");
    const isReopened = ["assigned", "in_progress"].includes(newTask.status);

    if (wasCompleted && isReopened) {
      for (const assigneeId of newTask.assignee_ids || []) {
        await queueEvent({
          eventType: "task_reopened",
          taskId: newTask.id,
          targetAgentId: assigneeId,
          priority: 1,
          payload: {
            task_title: newTask.title,
            old_status: oldTask.status,
            new_status: newTask.status,
          },
        });
      }
    }
  }

  // Reopened task
  const wasCompleted = ["done", "review"].includes(oldTask.status || "");
  const isReopened = ["assigned", "in_progress"].includes(newTask.status);

  if (wasCompleted && isReopened) {
    console.log(
      `\n🔄 Task REOPENED: ${newTask.title} (${oldTask.status} → ${newTask.status})`,
    );
    handleTaskReopened(
      newTask.id,
      newTask.title,
      newTask.assignee_ids,
      oldTask.status || "done",
    );
    return;
  }

  // Changed to 'assigned' (new assignment or rework)
  if (oldTask.status !== "assigned" && newTask.status === "assigned") {
    if (oldTask.status === "testing") {
      console.log(`\n🔄 Task rework: ${newTask.title}`);
      await triggerRework(newTask.id, newTask.title);
    } else {
      const oldAssignees = new Set(oldTask.assignee_ids || []);
      const added = (newTask.assignee_ids || []).filter(
        (id) => !oldAssignees.has(id),
      );
      if (added.length > 0) {
        console.log(`\n📋 Task assigned: ${newTask.title}`);
        await handleAssignment(
          newTask.id,
          added,
          newTask.title,
          newTask.status,
          newTask.description,
          newTask.agent_creator_id,
        );
      }
    }
  }

  // Changed to 'planning'
  if (oldTask.status !== "planning" && newTask.status === "planning") {
    console.log(`\n🎯 Task moved to planning: ${newTask.title}`);
    await triggerPlanning(newTask.id, newTask.title, newTask.description);
  }

  // Changed to 'blocked' - notify user that agent needs input
  if (oldTask.status !== "blocked" && newTask.status === "blocked") {
    console.log(`\n🚫 Task blocked: ${newTask.title}`);
    await notifySourceChannel(
      newTask.id,
      `🚫 "${newTask.title}" is blocked — the agent needs your input. Check Mission Control for details.`,
    );
  }

  // Changed to 'review' - notify Jarvis + user via Telegram
  if (oldTask.status !== "review" && newTask.status === "review") {
    console.log(`\n✅ Task ready for review: ${newTask.title}`);
    await triggerReviewNotification(newTask.id, newTask.title);
    await notifySourceChannel(
      newTask.id,
      `📋 "${newTask.title}" is ready for your review. Check Mission Control for details.`,
    );
  }

  // Changed to 'done' - notify user via Telegram
  if (oldTask.status !== "done" && newTask.status === "done") {
    await notifySourceChannel(
      newTask.id,
      `✅ "${newTask.title}" is done! Check results in Mission Control.`,
    );
  }
}

// ── Message Created ─────────────────────────────────────

export async function handleMessageCreated(message: {
  id: string;
  task_id: string;
  content: string;
  mentions: string[];
  from_agent_id: string | null;
}): Promise<void> {
  if (isMessageProcessed(message.id)) return;

  // Auto-subscribe author and mentioned agents
  if (message.from_agent_id) {
    await subscribeToTask(message.task_id, message.from_agent_id);
  }
  for (const mentionId of message.mentions || []) {
    if (mentionId !== message.from_agent_id) {
      await subscribeToTask(message.task_id, mentionId);
    }
  }

  // Load task context — skip if task was deleted
  const { data: task } = await supabase
    .from("tasks")
    .select("title, status, assignee_ids")
    .eq("id", message.task_id)
    .single();

  if (!task) {
    console.log(`   ⚠️ Task ${message.task_id} not found (deleted?), skipping message`);
    return;
  }

  const isUserMessage = !message.from_agent_id;
  const authorName = message.from_agent_id
    ? getAgentName(message.from_agent_id)
    : "The user";

  // Queue event for Heimdall ONLY when intelligence is needed:
  // - user_followup: user commented on done task → Heimdall decides whether to reopen
  // - blocked_response: user unblocked a task → Heimdall routes to agent
  // Regular agent messages are handled by daemon (subscribers, mentions)
  if (isUserMessage) {
    const eventType =
      task?.status === "done"
        ? "user_followup"
        : task?.status === "blocked"
          ? "blocked_response"
          : null; // normal user message — daemon handles via subscribers

    if (eventType) {
      await queueEvent({
        eventType,
        taskId: message.task_id,
        sourceAgentId: message.from_agent_id,
        messageId: message.id,
        priority: 1,
        payload: {
          content: message.content?.slice(0, 500),
          author: authorName,
          task_status: task?.status,
          task_title: task?.title,
        },
      });
    }
  }

  // Check for reopened task follow-up
  const reopenedMsg = checkReopenedTaskMessage(message.task_id, message.content);
  if (reopenedMsg) {
    console.log(`\n🔄 Follow-up message for reopened task!`);
    if (task?.assignee_ids?.length) {
      for (const assigneeId of task.assignee_ids) {
        const agent = agents.get(assigneeId);
        if (!agent) continue;
        clearCooldown(message.task_id, assigneeId);
        await pingAgent({
          agentName: agent.name,
          taskId: message.task_id,
          message: reopenedMsg,
        });
      }
    }
  }

  // Notify subscribers
  await notifySubscribers(message, task, authorName, isUserMessage);

  // Handle @mentions
  if (message.mentions?.length) {
    const filtered = message.mentions.filter(
      (id) => id !== message.from_agent_id,
    );
    if (filtered.length > 0) {
      // Route mentions through Heimdall for batch consolidation.
      // When 3 helpers respond to the same agent simultaneously,
      // Heimdall batches into ONE ping instead of 3 separate pings.
      console.log(`\n💬 Mention in: ${task?.title || "task"}`);
      await handleMentions(
        filtered,
        message.task_id,
        task?.title || "task",
        message.content,
      );
    }
  }
}

// ── Internal: Assignment ────────────────────────────────

async function handleAssignment(
  taskId: string,
  assigneeIds: string[],
  taskTitle: string,
  taskStatus: string,
  taskDescription?: string,
  agentCreatorId?: string,
): Promise<void> {
  // Subscribe assignees + creator
  for (const id of assigneeIds) await subscribeToTask(taskId, id);
  if (agentCreatorId) await subscribeToTask(taskId, agentCreatorId);

  if (taskStatus !== "assigned" && taskStatus !== "inbox") {
    console.log(`   ⏭️ Task status is '${taskStatus}', skipping trigger`);
    return;
  }

  const creatorName = agentCreatorId
    ? agents.get(agentCreatorId)?.name
    : undefined;

  for (const agentId of assigneeIds) {
    const agent = agents.get(agentId);
    if (!agent) {
      console.warn(`   ⚠️ Unknown agent ID: ${agentId}`);
      continue;
    }
    if (!shouldTrigger(taskId, agentId)) {
      console.log(`   ⏭️ Already triggered ${agent.name} recently`);
      continue;
    }
    markTriggered(taskId, agentId);

    const agentId_ = agent.name.toLowerCase();
    const message = tmpl.taskAssignment({
      taskId,
      taskTitle,
      agentId: agentId_,
      description: taskDescription,
      creatorMention: creatorName ? `@${creatorName}` : "the task creator",
    });

    console.log(`\n🔔 Triggering ${agent.name} for task: ${taskTitle}`);
    await spawnAgent(agent.name, message, {
      retryFn: () =>
        handleAssignment(
          taskId,
          [agentId],
          taskTitle,
          taskStatus,
          taskDescription,
          agentCreatorId,
        ),
    });
  }
}

// ── Internal: Subscriber Notification ───────────────────

async function notifySubscribers(
  message: { task_id: string; content: string; mentions: string[] },
  task: { title: string; status: string; assignee_ids: string[] } | null,
  authorName: string,
  isUserMessage: boolean,
): Promise<void> {
  const subscribers = await getTaskSubscribers(
    message.task_id,
    // Don't exclude any agent from subscriber list based on from_agent_id
    // We filter based on mentions below
  );
  if (!subscribers.length || !task) return;

  const isActive = !["done", "archived"].includes(task.status);
  const isUserFollowUp = task.status === "done" && isUserMessage;
  if (!isActive && !isUserFollowUp) return;

  const mentionedSet = new Set(message.mentions || []);
  const subscriberNames = subscribers.map((u) => getAgentName(u)).join(", ");

  if (isUserFollowUp) {
    console.log(`\n❓ Follow-up on DONE task: "${task.title}"`);
  } else {
    console.log(`\n📢 New message in "${task.title}" from ${authorName}`);
  }
  console.log(`   Notifying subscribers: ${subscriberNames}`);

  for (const agentUuid of subscribers) {
    const agent = agents.get(agentUuid);
    if (!agent) continue;

    // Skip @mentioned agents (they get mention triggers)
    if (mentionedSet.has(agentUuid)) {
      console.log(`   ⏭️ Skipping ${agent.name} (was @mentioned)`);
      continue;
    }

    // For done follow-ups, only notify assignees
    if (isUserFollowUp && !task.assignee_ids?.includes(agentUuid)) continue;

    // Clear cooldown for user follow-ups and blocked responses
    if (isUserFollowUp) clearCooldown(message.task_id, agentUuid);

    if (!shouldTrigger(message.task_id, agentUuid)) continue;
    markTriggered(message.task_id, agentUuid);

    const reason = buildSubscriberReason(
      task,
      message,
      authorName,
      agentUuid,
      isUserFollowUp,
    );

    console.log(`   🔔 Triggering ${agent.name} for task update`);
    await pingAgent({
      agentName: agent.name,
      taskId: message.task_id,
      message: reason,
    });
  }
}

function buildSubscriberReason(
  task: { status: string; assignee_ids: string[]; title: string },
  message: { task_id: string; content: string },
  authorName: string,
  agentUuid: string,
  isUserFollowUp: boolean,
): string {
  if (isUserFollowUp) {
    return tmpl.userFollowup({
      messageContent: message.content,
      taskId: message.task_id,
    });
  }
  if (task.status === "review") {
    return tmpl.reviewNotice(authorName);
  }
  if (task.status === "blocked") {
    const isAssignee = task.assignee_ids?.includes(agentUuid);
    if (isAssignee) {
      clearCooldown(message.task_id, agentUuid);
      return tmpl.blockedResponse({
        taskTitle: task.title,
        authorName,
        messageContent: message.content,
        taskId: message.task_id,
      });
    }
    return tmpl.blockedHelper(authorName);
  }
  return tmpl.subscriberUpdate(authorName, task.status);
}

// ── Internal: Mentions ──────────────────────────────────

async function handleMentions(
  mentionedIds: string[],
  taskId: string,
  taskTitle: string,
  messageContent: string,
): Promise<void> {
  const { data: task } = await supabase
    .from("tasks")
    .select("status, assignee_ids")
    .eq("id", taskId)
    .single();

  // Skip if task deleted or archived
  if (!task) {
    console.log(`   ⚠️ Task ${taskId} not found (deleted?), skipping mentions`);
    return;
  }
  if (task.status === "archived") {
    console.log(`   ⏭️ Skipping mentions on archived task`);
    return;
  }

  // Skip celebratory mentions on done tasks
  if (task.status === "done") {
    const celebrationPatterns = /^(great|thanks|thank you|awesome|nice|good|well done|congrats|perfect|excellent|👍|🎉|✅)/i;
    const isSubstantive = messageContent.length > 100 || !celebrationPatterns.test(messageContent.trim());
    if (!isSubstantive) {
      console.log(`   ⏭️ Skipping celebratory mention on done task`);
      return;
    }
  }

  // Route ALL mentions through Heimdall for batch consolidation.
  //
  // Why: When Agent A asks "@Shuri @Fury review this", and both respond
  // with "@AgentA here's my review" within seconds, Heimdall batches
  // them into ONE ping: "Shuri and Fury both responded. Check comments."
  //
  // Done tasks get done_task_followup (Heimdall decides reopen).
  // Active tasks get mention (Heimdall consolidates + pings once).
  const eventType = task.status === "done" ? "done_task_followup" : "mention";
  const priority = task.status === "done" ? 1 : 0;

  for (const agentId of mentionedIds) {
    const agent = agents.get(agentId);
    if (!agent) continue;

    console.log(`   📥 Queuing ${eventType} for ${agent.name}`);
    await queueEvent({
      eventType,
      taskId,
      targetAgentId: agentId,
      priority,
      payload: {
        task_title: taskTitle,
        message_content: messageContent.slice(0, 500),
        task_status: task.status,
        action_needed: eventType === "done_task_followup"
          ? "Decide whether to reopen task and ping mentioned agent"
          : "Ping agent about mention — batch if multiple mentions for same agent",
      },
    });
  }
}

// ── Internal: Planning ──────────────────────────────────

async function triggerPlanning(
  taskId: string,
  taskTitle: string,
  taskDescription?: string,
): Promise<void> {
  const { data: exists } = await supabase
    .from("tasks")
    .select("id")
    .eq("id", taskId)
    .single();

  if (!exists) {
    console.log(`   ⚠️ Task ${taskId} not found, skipping planning`);
    return;
  }

  console.log(`   🎯 Triggering Jarvis for planning Q&A`);
  const message = tmpl.planning({ taskId, taskTitle, description: taskDescription });

  await spawnAgent("jarvis", message, {
    timeout: JARVIS_TIMEOUT,
    retryFn: () => triggerPlanning(taskId, taskTitle, taskDescription),
  });
}

// ── Internal: Review Notification ───────────────────────

async function triggerReviewNotification(
  taskId: string,
  taskTitle: string,
): Promise<void> {
  const message = tmpl.reviewNotification({ taskId, taskTitle });

  console.log(`   → Jarvis triggered for review notification`);
  await spawnAgent("jarvis", message, {
    retryFn: () => triggerReviewNotification(taskId, taskTitle),
  });
}

/**
 * Notify source channel (Telegram/Slack) about a task update.
 * Daemon sends directly — agents should NEVER send to Telegram.
 *
 * Called on: review, done, blocked (user-facing), notify-user command
 */
export async function notifySourceChannel(
  taskId: string,
  message: string,
): Promise<void> {
  const { data: task } = await supabase
    .from("tasks")
    .select("source")
    .eq("id", taskId)
    .single();

  const source = task?.source as { channel?: string; chat_id?: string } | null;
  if (!source?.channel || !source?.chat_id) return;

  console.log(`   📱 Notifying ${source.channel}:${source.chat_id}`);

  const { spawn: spawnProc } = await import("child_process");

  const proc = spawnProc(
    "openclaw",
    ["message", "send", "--channel", source.channel, "--target", source.chat_id, "--message", message],
    { timeout: 15000 },
  );

  proc.on("error", (err: Error) => {
    console.error(`   ❌ Telegram notify failed:`, err.message);
  });

  proc.on("close", (code: number) => {
    if (code === 0) {
      console.log(`   ✅ Telegram notified`);
    } else {
      console.error(`   ❌ Telegram notify exited code ${code}`);
    }
  });
}

// ── Internal: Rework ────────────────────────────────────

async function triggerRework(
  taskId: string,
  _taskTitle: string,
): Promise<void> {
  const { data: task } = await supabase
    .from("tasks")
    .select("assignee_ids, test_results")
    .eq("id", taskId)
    .single();

  if (!task?.assignee_ids?.length) return;

  const msg = tmpl.rework({
    taskId,
    testResults: task.test_results || "No specific test results recorded.",
  });

  for (const assigneeId of task.assignee_ids) {
    const agent = agents.get(assigneeId);
    if (!agent) continue;
    clearCooldown(taskId, assigneeId);
    await pingAgent({ agentName: agent.name, taskId, message: msg });
  }
}

// ── Internal: Reopened Tasks ────────────────────────────

const reopenedTasks: Map<
  string,
  { assigneeIds: string[]; title: string; triggered: boolean }
> = new Map();

function handleTaskReopened(
  taskId: string,
  taskTitle: string,
  assigneeIds: string[],
  previousStatus: string,
): void {
  reopenedTasks.set(taskId, {
    assigneeIds,
    title: taskTitle,
    triggered: false,
  });
  console.log(`   ⏳ Waiting for follow-up message (2 min timeout)...`);

  setTimeout(async () => {
    const entry = reopenedTasks.get(taskId);
    if (!entry || entry.triggered) return;
    entry.triggered = true;
    reopenedTasks.delete(taskId);

    console.log(`\n⏰ Reopened task timeout: ${taskTitle}`);
    const msg = tmpl.reopenedNoMessage({ taskId, previousStatus });

    for (const assigneeId of entry.assigneeIds) {
      const agent = agents.get(assigneeId);
      if (!agent) continue;
      clearCooldown(taskId, assigneeId);
      await pingAgent({ agentName: agent.name, taskId, message: msg });
    }
  }, 120000);
}

function checkReopenedTaskMessage(
  taskId: string,
  messageContent: string,
): string | null {
  const entry = reopenedTasks.get(taskId);
  if (!entry || entry.triggered) return null;

  entry.triggered = true;
  reopenedTasks.delete(taskId);
  return tmpl.reopenedWithMessage({ taskId, messageContent });
}

// ── Utility ─────────────────────────────────────────────

async function getAgentDeliveryContext(
  agentName: string,
): Promise<{ channel: string; chat_id: string } | null> {
  try {
    const sessionsPath = path.join(
      process.env.HOME || "/home/ubuntu",
      `.openclaw/agents/${agentName.toLowerCase()}/sessions/sessions.json`,
    );
    if (!fs.existsSync(sessionsPath)) return null;

    const sessions = JSON.parse(fs.readFileSync(sessionsPath, "utf-8"));
    const mainSession =
      sessions[`agent:${agentName.toLowerCase()}:main`];

    if (!mainSession?.deliveryContext) return null;

    const ctx = mainSession.deliveryContext;
    if (ctx.channel && ctx.to) {
      let chatId = ctx.to;
      if (chatId.startsWith(`${ctx.channel}:`)) {
        chatId = chatId.substring(ctx.channel.length + 1);
      }
      return { channel: ctx.channel, chat_id: chatId };
    }
    return null;
  } catch {
    return null;
  }
}
