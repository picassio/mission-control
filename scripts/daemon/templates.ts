/**
 * Message templates for agent triggers.
 *
 * All the "what to say" logic is here. Handlers just pick the right template.
 * Templates return the message string; they don't spawn anything.
 */

// ── Task Assignment (full onboarding prompt) ────────────

export function taskAssignment(p: {
  taskId: string;
  taskTitle: string;
  agentId: string;
  description?: string;
  creatorMention: string;
}): string {
  const desc = p.description ? p.description.substring(0, 500) : p.taskTitle;
  return `TASK: "${p.taskTitle}"

⚠️ **YOU MAY HAVE WORKED ON THIS TASK BEFORE.** Your memory resets each session.
The task history contains everything - READ IT FIRST!

═══════════════════════════════════════════════════════════
STEP 1: READ EVERYTHING (Task + Messages + Documents)
═══════════════════════════════════════════════════════════

\`\`\`
mc task ${p.taskId}
mc messages --task ${p.taskId}
mc docs --task ${p.taskId}
\`\`\`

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
mc task ${p.taskId} --status in_progress --agent ${p.agentId}
mc message --task ${p.taskId} --agent ${p.agentId} --stdin << 'EOF'
[Natural acknowledgment]
EOF
\`\`\`

═══════════════════════════════════════════════════════════
STEP 3: ⚠️ MANDATORY COLLABORATION CHECK
═══════════════════════════════════════════════════════════
Task: ${desc}

**🛑 Before doing ANY work, you MUST:**

1. Check your team: \`mc agents --verbose\`
2. Find a teammate whose expertise is relevant
3. Ask them a specific question:
\`\`\`
mc message --task ${p.taskId} --agent ${p.agentId} --stdin << 'EOF'
Taking on this task. @[RelevantAgent] - [Specific question about their domain]
EOF
\`\`\`
4. Set status to blocked and WAIT: \`mc task ${p.taskId} --status blocked --agent ${p.agentId}\`

**Exception:** Simple, single-domain tasks that ONLY need your expertise.
For research/analysis/multi-domain tasks → **ASK FIRST.**

═══════════════════════════════════════════════════════════
STEP 4: DO THE WORK
═══════════════════════════════════════════════════════════
If you asked for collaboration, read responses first:
\`mc messages --task ${p.taskId}\`

═══════════════════════════════════════════════════════════
STEP 5: Save Deliverables & Register Documents
═══════════════════════════════════════════════════════════
\`\`\`
mc doc register --file deliverables/my-report.md --agent ${p.agentId} --task ${p.taskId}
\`\`\`

═══════════════════════════════════════════════════════════
STEP 6: Post Summary & Submit for Review
═══════════════════════════════════════════════════════════
\`\`\`
mc message --task ${p.taskId} --agent ${p.agentId} --stdin << 'EOF'
## Summary
[Brief summary]
${p.creatorMention} - Ready for your review!
EOF
mc task ${p.taskId} --status review --agent ${p.agentId}
\`\`\`

═══════════════════════════════════════════════════════════
CRITICAL REMINDERS
═══════════════════════════════════════════════════════════
- **ALWAYS @mention ${p.creatorMention}** when submitting for review
- Do NOT @mention yourself (you are ${p.agentId})
- Use heredoc for messages: \`--stdin << 'EOF'\`
- Register documents: \`mc doc register --task ${p.taskId}\`

START NOW by reading the task and messages.`;
}

// ── Planning (Jarvis Q&A) ───────────────────────────────

export function planning(p: {
  taskId: string;
  taskTitle: string;
  description?: string;
}): string {
  const desc = p.description ? p.description.substring(0, 500) : "";
  return `PLANNING MODE: "${p.taskTitle}"

Ask clarifying questions to understand this task before assigning.

**Task:** ${p.taskTitle}
**Description:** ${desc || "(none)"}

**Steps:**
1. Post a natural acknowledgment
2. Ask 3-5 clarifying questions (one at a time, with options):
   - Goal/Outcome, Audience, Constraints, Success Criteria, Dependencies
3. Wait for user responses (STOP after each question)
4. When enough info gathered, summarize and assign:
   \`mc task ${p.taskId} --status assigned --agent jarvis\`

Use \`mc message --task ${p.taskId} --content '...' --agent jarvis\` for each question.

⚠️ Ask ONE question at a time, wait for response. Don't answer your own questions.`;
}

// ── Mention ─────────────────────────────────────────────

export function mention(p: {
  taskTitle: string;
  messageContent: string;
  taskId: string;
  isBlocked: boolean;
  isAssignee: boolean;
}): string {
  if (p.isBlocked && p.isAssignee) {
    return blockedResponse({
      taskTitle: p.taskTitle,
      authorName: "Someone",
      messageContent: p.messageContent,
      taskId: p.taskId,
    });
  }
  return `You were @mentioned in "${p.taskTitle}". Check what they need and respond.`;
}

// ── Subscriber Reasons ──────────────────────────────────

export function userFollowup(p: {
  messageContent: string;
  taskId: string;
}): string {
  return `❓ FOLLOW-UP on completed task!

The user posted a message on this DONE task:
"${p.messageContent.slice(0, 500)}"

This could be:
1. A question needing clarification → Just answer it
2. A request for changes → Set status to 'in_progress', make changes, re-submit
3. Additional context → Acknowledge and incorporate if needed

Read the message, DECIDE what's needed, and respond appropriately.`;
}

export function blockedResponse(p: {
  taskTitle: string;
  authorName: string;
  messageContent: string;
  taskId: string;
}): string {
  return `🚨 BLOCKED TASK GOT A RESPONSE!

You set "${p.taskTitle}" to BLOCKED waiting for input. ${p.authorName} has now responded!

**THEIR RESPONSE:**
"${p.messageContent.slice(0, 800)}"

**ACTION REQUIRED:**
1. Read their input (and full context with \`mc messages --task ${p.taskId}\`)
2. Acknowledge their response
3. UNBLOCK: \`mc task ${p.taskId} --status in_progress\`
4. CONTINUE WORKING

Do NOT remain blocked - you have the input you were waiting for!`;
}

export function reviewNotice(authorName: string): string {
  return `${authorName} set the task to REVIEW. As a subscriber:
1. Read the deliverable/summary
2. Post feedback or approval
3. If you're the task creator, you can mark it done`;
}

export function subscriberUpdate(
  authorName: string,
  taskStatus: string,
): string {
  if (taskStatus === "in_progress") {
    return `${authorName} posted an update. Check if you need to respond or collaborate.`;
  }
  return `New message from ${authorName}. Check if you need to respond or take action.`;
}

export function blockedHelper(authorName: string): string {
  return `${authorName} posted on a blocked task. Check if you can help unblock it.`;
}

// ── Reopened Tasks ──────────────────────────────────────

export function reopenedNoMessage(p: {
  taskId: string;
  previousStatus: string;
}): string {
  return `⚠️ TASK REOPENED (was: ${p.previousStatus})

The user reopened this task but didn't add a new message.
Please check the task and messages for any issues:

\`\`\`
mc task ${p.taskId}
mc messages --task ${p.taskId}
\`\`\`

Then ask if they need something specific, or re-review your work.`;
}

export function reopenedWithMessage(p: {
  taskId: string;
  messageContent: string;
}): string {
  return `⚠️ TASK REOPENED with follow-up request!

The user reopened this completed task and added:
"${p.messageContent.slice(0, 500)}"

Please address their concern. Read full context first:
\`\`\`
mc task ${p.taskId}
mc messages --task ${p.taskId}
\`\`\``;
}

// ── Rework ──────────────────────────────────────────────

export function rework(p: {
  taskId: string;
  testResults: string;
}): string {
  return `🔄 REWORK REQUIRED - Tests Failed

Your task failed testing and needs fixes:
\`\`\`
${p.testResults}
\`\`\`

Steps:
1. Read the test results above
2. Read the full task: \`mc task ${p.taskId}\`
3. Fix the issues identified
4. Set status back to 'review': \`mc task ${p.taskId} --status review\``;
}

// ── Review Notification (Source Channel) ────────────────

export function reviewNotification(p: {
  taskId: string;
  taskTitle: string;
  source?: { channel?: string; chat_id?: string } | null;
}): string {
  if (p.source?.channel && p.source?.chat_id) {
    return `🔔 Task Ready for Review: "${p.taskTitle}"

Source Channel: ${p.source.channel}:${p.source.chat_id}

Get the deliverable summary:
\`\`\`bash
mc task ${p.taskId}
mc messages --task ${p.taskId}
\`\`\`

Then notify the source:
\`\`\`bash
openclaw message send --channel ${p.source.channel} --target ${p.source.chat_id} --message 'Your request "${p.taskTitle}" is ready for review! Full details in Mission Control.'
\`\`\``;
  }

  return `🔔 Task Ready for Review: "${p.taskTitle}"

⚠️ NO SOURCE CHANNEL RECORDED - the requester won't be automatically notified.

Check task summary:
\`\`\`
mc task ${p.taskId}
mc messages --task ${p.taskId}
\`\`\``;
}

// ── Jarvis Heartbeat ────────────────────────────────────

export function scrumMaster(): string {
  return `🎯 SCRUM MASTER HEARTBEAT

You are the team lead. Time for your regular check-in!

1. **Check ALL active tasks:** \`mc tasks --active\`
2. **BLOCKED tasks:** Read messages, identify blocker, @mention the right person
3. **IN_PROGRESS with no activity:** Ping the assignee for status
4. **ASSIGNED too long:** Remind assignee or reassign
5. **Collaboration opportunities:** Connect teammates who should work together

**TAKE ACTION** - don't just report status. Unblock agents, connect teammates, escalate if needed.`;
}
