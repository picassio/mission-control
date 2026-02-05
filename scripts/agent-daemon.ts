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

// Cleanup old entries every 5 minutes
const CLEANUP_INTERVAL = 5 * 60 * 1000;
const TRIGGER_COOLDOWN = 5 * 60 * 1000; // Don't re-trigger same task/agent for 5 minutes

// Store trigger timestamps
const triggerTimestamps: Map<string, number> = new Map();

// Collaboration suggestions based on task content
// Maps keywords to relevant agent specialists
const COLLABORATION_MAP: Record<string, { agent: string; reason: string }[]> = {
  // Security & Risk
  security: [{ agent: "Fury", reason: "security assessment" }],
  risk: [
    { agent: "Fury", reason: "risk analysis" },
    { agent: "Vision", reason: "data-driven risk metrics" },
  ],
  vulnerability: [
    { agent: "Fury", reason: "security review" },
    { agent: "Shuri", reason: "technical patches" },
  ],
  audit: [
    { agent: "Fury", reason: "security audit" },
    { agent: "Shuri", reason: "code review" },
  ],

  // Technical & Code
  code: [
    { agent: "Shuri", reason: "implementation" },
    { agent: "Friday", reason: "automation" },
  ],
  api: [
    { agent: "Shuri", reason: "API design" },
    { agent: "Friday", reason: "integration" },
  ],
  database: [
    { agent: "Shuri", reason: "data architecture" },
    { agent: "Wong", reason: "knowledge structure" },
  ],
  architecture: [
    { agent: "Shuri", reason: "system design" },
    { agent: "Wong", reason: "patterns research" },
  ],
  bug: [
    { agent: "Shuri", reason: "debugging" },
    { agent: "Friday", reason: "diagnostics" },
  ],

  // Research & Knowledge
  research: [
    { agent: "Wong", reason: "deep research" },
    { agent: "Vision", reason: "data analysis" },
  ],
  analysis: [
    { agent: "Vision", reason: "quantitative analysis" },
    { agent: "Wong", reason: "qualitative research" },
  ],
  documentation: [
    { agent: "Wong", reason: "knowledge management" },
    { agent: "Quill", reason: "writing" },
  ],

  // Finance & Investment
  investment: [
    { agent: "Vision", reason: "financial analysis" },
    { agent: "Fury", reason: "risk assessment" },
  ],
  financial: [
    { agent: "Vision", reason: "data modeling" },
    { agent: "Pepper", reason: "budget planning" },
  ],
  market: [
    { agent: "Vision", reason: "market analysis" },
    { agent: "Wong", reason: "market research" },
  ],
  budget: [
    { agent: "Pepper", reason: "budget management" },
    { agent: "Vision", reason: "cost analysis" },
  ],

  // Operations & Planning
  plan: [
    { agent: "Pepper", reason: "project planning" },
    { agent: "Jarvis", reason: "coordination" },
  ],
  schedule: [
    { agent: "Pepper", reason: "scheduling" },
    { agent: "Friday", reason: "calendar automation" },
  ],
  workflow: [
    { agent: "Pepper", reason: "process design" },
    { agent: "Shuri", reason: "automation" },
  ],

  // Creative & Communication
  creative: [
    { agent: "Loki", reason: "creative direction" },
    { agent: "Wanda", reason: "innovative ideas" },
  ],
  design: [
    { agent: "Loki", reason: "design concepts" },
    { agent: "Shuri", reason: "technical design" },
  ],
  content: [
    { agent: "Quill", reason: "content creation" },
    { agent: "Loki", reason: "creative angle" },
  ],
  writing: [
    { agent: "Quill", reason: "copywriting" },
    { agent: "Wong", reason: "fact-checking" },
  ],
  marketing: [
    { agent: "Quill", reason: "messaging" },
    { agent: "Loki", reason: "creative campaigns" },
  ],

  // Strategy
  strategy: [
    { agent: "Jarvis", reason: "strategic oversight" },
    { agent: "Vision", reason: "data-driven strategy" },
  ],
};

// Get collaboration suggestions based on task title and description
function getCollaborationSuggestions(
  taskTitle: string,
  taskDescription: string | undefined,
  assignedAgent: string,
): string {
  const text = `${taskTitle} ${taskDescription || ""}`.toLowerCase();
  const suggestions: Map<string, string> = new Map(); // agent -> reason

  for (const [keyword, collaborators] of Object.entries(COLLABORATION_MAP)) {
    if (text.includes(keyword)) {
      for (const { agent, reason } of collaborators) {
        // Don't suggest the assigned agent to collaborate with themselves
        if (agent.toLowerCase() !== assignedAgent.toLowerCase()) {
          // Keep the first (most relevant) reason for each agent
          if (!suggestions.has(agent)) {
            suggestions.set(agent, reason);
          }
        }
      }
    }
  }

  if (suggestions.size === 0) {
    return "Consider asking teammates for input if you're unsure about any aspect.";
  }

  const lines = Array.from(suggestions.entries())
    .slice(0, 3) // Max 3 suggestions
    .map(([agent, reason]) => `- @${agent} for ${reason}`);

  return `**Suggested collaborators for this task:**
${lines.join("\n")}

Before finalizing, consider asking them for input!`;
}

// Track processed message IDs to prevent duplicate mention triggers
const processedMessageIds: Set<string> = new Set();
const MAX_PROCESSED_IDS = 1000; // Limit memory usage

// Track intervals for cleanup on shutdown
let cleanupInterval: ReturnType<typeof setInterval> | null = null;
let statusInterval: ReturnType<typeof setInterval> | null = null;
let documentInterval: ReturnType<typeof setInterval> | null = null;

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
}

// Normalize agent identifier to lowercase name for consistent tracking
function normalizeAgentId(agentId: string): string {
  // If it's a UUID (from database), look up the agent name
  const agent = agents.get(agentId);
  if (agent) {
    return agent.name.toLowerCase();
  }
  // Otherwise assume it's already a name
  return agentId.toLowerCase();
}

// Check if we should trigger this task/agent combo
function shouldTrigger(taskId: string, agentId: string): boolean {
  const normalizedId = normalizeAgentId(agentId);
  const key = `${taskId}:${normalizedId}`;
  const lastTrigger = triggerTimestamps.get(key);

  if (lastTrigger && Date.now() - lastTrigger < TRIGGER_COOLDOWN) {
    return false; // Too soon, skip
  }

  // Check if agent is already running (using normalized name)
  if (runningAgents.has(normalizedId)) {
    console.log(`   ⏭️ Agent ${normalizedId} already running, skipping`);
    return false;
  }

  return true;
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

    const message = `TASK ASSIGNED: "${taskTitle}"

⚡ **FIRST: Announce you're starting (be natural, not robotic!):**
\`\`\`
mc task ${taskId} --status in_progress --agent ${agentId}
mc message --task ${taskId} --content '[Write a brief, natural acknowledgment in YOUR voice - e.g. "Taking this one!", "Interesting - diving in!", "On it, checking the context first..."]' --agent ${agentId}
\`\`\`

Now proceed with the task:

═══════════════════════════════════════════════════════════
STEP 1: READ FULL CONTEXT (Task + All Comments)
═══════════════════════════════════════════════════════════
\`\`\`
mc task ${taskId}
mc messages --task ${taskId}
\`\`\`

Read ALL messages carefully! Other agents may have:
- Started work you should continue
- Posted findings you should build on
- Asked questions you should answer
- Provided context that affects your approach

═══════════════════════════════════════════════════════════
STEP 2: COLLABORATE BEFORE COMPLETING
═══════════════════════════════════════════════════════════
Task: ${desc}

🤝 **COLLABORATION IS MANDATORY** - You MUST involve at least one teammate!

${getCollaborationSuggestions(taskTitle, taskDescription, agentId)}

**Before you finish, you MUST either:**
1. Ask a question to a teammate and WAIT for their response, OR
2. Explicitly explain why solo work is appropriate for this specific task

Example collaboration message:
\`\`\`
mc message --task ${taskId} --content 'Starting work on this. @Fury - could you review the risk implications? @Wong - any relevant research I should consider?' --agent ${agentId}
\`\`\`

Then WAIT for responses before finalizing your work!

═══════════════════════════════════════════════════════════
STEP 3: Do The Work
═══════════════════════════════════════════════════════════

- **Build on others' work** - Reference what teammates said
- **Share your reasoning** - "I think X because Y" not just "X"
- **Admit uncertainty** - "I'm not sure, @Agent what do you think?"

DON'T just post a wall of text and leave. ENGAGE with the discussion!

═══════════════════════════════════════════════════════════
STEP 4: Save Deliverables & Register Documents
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
STEP 5: Post Results & ENGAGE in Comments
═══════════════════════════════════════════════════════════
Post your work AND engage with teammates:
\`\`\`
mc message --task ${taskId} --content '## [Your Work Title]

### Building on Previous Work
[Reference specific points from teammates: "@Shuri raised X, so I focused on..."]

### My Findings
[Key findings - explain your reasoning]

### Questions for the Team
[Ask real questions - you want answers!]
- @Agent1 - what do you think about X?
- @Agent2 - does this align with your findings?

### Deliverables
[Files created: deliverables/my-report.md]

### Next Steps & Open Issues
[What needs to happen next? What are you unsure about?]

${creatorMention} - Ready for review!' --agent ${agentId}
\`\`\`

**Remember: Great teamwork = React to others + Ask questions + Share reasoning**

═══════════════════════════════════════════════════════════
STEP 6: Wait for Responses OR Submit for Review/Testing
═══════════════════════════════════════════════════════════

⚠️ **IF YOU ASKED QUESTIONS** with @mentions:
   → **DO NOT mark complete yet!**
   → Wait for teammates to respond
   → The task stays in_progress until discussion completes
   → You can say "Waiting for input from @Agent before proceeding"

✅ **IF work is complete AND no pending questions**, decide the appropriate status:

- **\`review\`** — For research, analysis, reports, plans, recommendations
- **\`testing\`** — For code, configs, scripts, technical implementations

Use your judgment based on the task nature. When unsure, ask @Jarvis.

⚠️ CRITICAL REMINDERS:
- READ existing comments FIRST - they are your context!
- If you create files, run \`mc doc register --task ${taskId}\`!
- **Don't submit with unanswered @mentions!**
- @mention ${creatorMention} so they're notified
- **SHELL QUOTING**: Use single quotes for text with $ signs:
  \`mc message --content 'Price is $100'\` ✅
  \`mc message --content "Price is $100"\` ❌ ($ gets stripped!)

START NOW by reading the task and messages.`;

    // Use gateway (not --local) for better reliability
    // Use spawn with proper argument handling to avoid shell escaping issues

    // Use task-specific session ID to avoid lock conflicts between concurrent triggers
    const sessionId = `task-${taskId}-${agentId}`;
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
      console.error(`   ❌ Process spawn error for ${agentName}:`, err.message);
    });

    agentProcess.on("close", (code: number) => {
      // Remove from running set when done
      runningAgents.delete(agentId);

      if (code !== 0) {
        // Log detailed error info for debugging
        const errorLine =
          stderr.split("\n")[0] || stdout.split("\n")[0] || "Unknown error";
        console.error(
          `   ❌ Agent ${agentName} error (code ${code}):`,
          errorLine,
        );
        if (stderr && stderr.length > errorLine.length) {
          console.error(`      Full stderr: ${stderr.slice(0, 500)}`);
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

async function notifyTaskCompletion(
  taskId: string,
  taskTitle: string,
  status: string,
) {
  // Send Telegram notification when a task is completed or ready for review
  const statusEmoji = status === "done" ? "✅" : "👀";
  const statusText = status === "done" ? "completed" : "ready for review";

  const message = `${statusEmoji} Task ${statusText}: "${taskTitle}"\n\nView details: mc task ${taskId}\nRead comments: mc messages --task ${taskId}`;

  console.log(`   📱 Sending Telegram notification...`);

  const telegramProcess = spawn(
    "openclaw",
    [
      "agent",
      "--agent",
      "jarvis",
      "--channel",
      "telegram",
      "--reply-to",
      "433638384",
      "--deliver",
      "--message",
      message,
    ],
    { timeout: 60000 },
  );

  telegramProcess.on("error", (err: Error) => {
    console.error(`   ❌ Telegram process error:`, err.message);
  });

  telegramProcess.on("close", (code: number) => {
    if (code !== 0) {
      console.error(
        `   ❌ Failed to send Telegram notification (code ${code})`,
      );
    } else {
      console.log(`   ✅ Telegram notification sent for task ${status}`);
    }
  });
}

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
    console.error(`   ❌ Planning process error:`, err.message);
  });

  planningProcess.on("close", (code: number) => {
    runningAgents.delete("jarvis");
    if (code !== 0) {
      console.error(`   ❌ Planning error (code ${code})`);
    } else {
      console.log(`   ✅ Jarvis started planning`);
    }
  });

  console.log(`   → Jarvis triggered for planning`);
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

    // Special handling for Jarvis - he needs to do TWO things:
    // 1. Reply in the task comments (collaborate with agents)
    // 2. Send summary to Telegram (notify user)
    if (agentNameLower === "jarvis") {
      console.log(
        `   🤝 Triggering Jarvis to collaborate in task AND notify on Telegram`,
      );

      // First: Trigger Jarvis to participate in task discussion
      const taskMessage = `You were @mentioned in task "${taskTitle}".

⚡ **FIRST: Acknowledge naturally (in YOUR voice, not robotic!):**
\`\`\`
mc message --task ${taskId} --content '[Brief, natural response - e.g. "Good question, let me think...", "Checking this out...", "Hmm, interesting point..."]' --agent jarvis
\`\`\`

Now proceed:

STEP 1: Read the full task context
\`\`\`
mc messages --task ${taskId}
\`\`\`

STEP 2: Respond thoughtfully to collaborate with the team
\`\`\`
mc message --task ${taskId} --content '[Your response - answer questions, give direction, share your perspective]' --agent jarvis
\`\`\`

STEP 4: You're the Squad Lead. If agents are asking questions:
- Answer them directly in the task comments
- Make decisions when needed
- Delegate follow-up work if appropriate
- **If you ask follow-up questions, DON'T mark the task done - wait for responses!**

The task comments are the shared workspace. Participate in the discussion!`;

      runningAgents.add(agentNameLower);

      // Use spawn for Jarvis task collaboration (avoids shell escaping issues)

      // Use task-specific session ID for Jarvis
      const jarvisSessionId = `task-${taskId}-jarvis`;
      const jarvisProcess = spawn(
        "openclaw",
        [
          "agent",
          "--agent",
          "jarvis",
          "--session-id",
          jarvisSessionId,
          "--message",
          taskMessage,
        ],
        {
          timeout: 180000,
        },
      );

      let jarvisStderr = "";
      jarvisProcess.stderr?.on("data", (data: Buffer) => {
        jarvisStderr += data.toString();
      });

      jarvisProcess.on("error", (err: Error) => {
        runningAgents.delete(agentNameLower);
        console.error(`   ❌ Jarvis process error:`, err.message);
      });

      jarvisProcess.on("close", (code: number) => {
        runningAgents.delete(agentNameLower);
        if (code !== 0) {
          console.error(
            `   ❌ Failed to trigger Jarvis for task (code ${code}):`,
            jarvisStderr.split("\n")[0] || "Unknown error",
          );
        } else {
          console.log(`   ✅ Jarvis participated in task`);

          // After task participation, also notify on Telegram
          const telegramMessage = `Task "${taskTitle}" - agents are collaborating and may need your input. Read the discussion: mc messages --task ${taskId}`;

          // Use spawn for Telegram too
          const telegramProcess = spawn(
            "openclaw",
            [
              "agent",
              "--agent",
              "jarvis",
              "--channel",
              "telegram",
              "--reply-to",
              "433638384",
              "--deliver",
              "--message",
              telegramMessage,
            ],
            { timeout: 60000 },
          );

          telegramProcess.on("close", (teleCode: number) => {
            if (teleCode !== 0) {
              console.error(
                `   ❌ Failed to send Telegram update (code ${teleCode})`,
              );
            } else {
              console.log(`   ✅ Jarvis sent Telegram update`);
            }
          });
        }
      });

      console.log(`   → Jarvis triggered for task collaboration`);
      continue;
    }

    // For other agents, give detailed instructions
    const message = `You were @mentioned in task "${taskTitle}".

⚡ **FIRST: Acknowledge naturally (in YOUR voice, not robotic!):**
\`\`\`
mc message --task ${taskId} --content '[Brief, natural response in your personality - e.g. "On it!", "Let me take a look...", "Interesting, checking..."]' --agent ${agentNameLower}
\`\`\`

Now proceed:

STEP 1: Read the task context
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
      console.error(`   ❌ Process error for ${agent.name}:`, err.message);
    });

    agentProcess.on("close", () => {
      runningAgents.delete(agentNameLower);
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
        };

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

        // Note: Testing workflow is handled by agents themselves via @mentions
        // The daemon no longer auto-triggers testers - agents read HEARTBEAT.md
        // and decide whether to use 'testing' or 'review' status

        // When task moves to 'review', trigger the creator (Jarvis) to review it
        // This ensures the creator is notified even if the worker forgot to @mention them
        if (oldTask.status !== "review" && newTask.status === "review") {
          console.log(`\n👀 Task ready for review: ${newTask.title}`);

          // Find the creator to notify
          const creatorId = newTask.agent_creator_id;
          if (creatorId) {
            const creator = agents.get(creatorId);
            if (creator && shouldTrigger(newTask.id, creatorId)) {
              markTriggered(newTask.id, creatorId);
              console.log(
                `   📣 Auto-notifying ${creator.name} (task creator) for review`,
              );

              // Trigger creator to review
              const reviewMessage = `Task "${newTask.title}" is ready for your REVIEW.

You created this task. An agent has completed their work and set status to 'review'.

STEP 1: Read the work done
\`\`\`
mc task ${newTask.id}
mc messages --task ${newTask.id}
mc docs --task ${newTask.id}
\`\`\`

STEP 2: Review and decide
- If work is GOOD: Mark as done with feedback
- If work NEEDS FIXES: Comment with issues and set back to 'assigned'

\`\`\`
# If approved:
mc message --task ${newTask.id} --content '✅ Reviewed and approved! [Your feedback]' --agent ${creator.name.toLowerCase()}
mc task ${newTask.id} --status done --agent ${creator.name.toLowerCase()}

# If needs work:
mc message --task ${newTask.id} --content '❌ Needs revision: [Issues found]' --agent ${creator.name.toLowerCase()}
mc task ${newTask.id} --status assigned --agent ${creator.name.toLowerCase()}
\`\`\``;

              const sessionId = `review-${newTask.id}-${creator.name.toLowerCase()}`;
              const reviewProcess = spawn(
                "openclaw",
                [
                  "agent",
                  "--agent",
                  creator.name.toLowerCase(),
                  "--session-id",
                  sessionId,
                  "--message",
                  reviewMessage,
                ],
                { timeout: 180000 },
              );

              reviewProcess.on("error", (err: Error) => {
                console.error(`   ❌ Review trigger error:`, err.message);
              });

              reviewProcess.on("close", (code: number) => {
                if (code !== 0) {
                  console.error(`   ❌ Review trigger failed (code ${code})`);
                } else {
                  console.log(`   ✅ ${creator.name} triggered for review`);
                }
              });
            }
          }
        }

        // Notify on Telegram when task is marked as 'done' or 'review'
        if (
          (oldTask.status !== "done" && newTask.status === "done") ||
          (oldTask.status !== "review" && newTask.status === "review")
        ) {
          console.log(`\n✅ Task ${newTask.status}: ${newTask.title}`);
          await notifyTaskCompletion(newTask.id, newTask.title, newTask.status);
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

        if (message.mentions?.length > 0) {
          // Filter out self-mentions (agent mentioning themselves)
          const filteredMentions = message.mentions.filter(
            (mentionId) => mentionId !== message.from_agent_id,
          );

          if (filteredMentions.length === 0) {
            console.log(`\n💬 Skipping self-mention in message`);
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

  console.log("\n✅ Watching for task assignments...\n");
}

process.on("SIGINT", () => {
  console.log("\n🛑 Shutting down...");

  // Clean up intervals to prevent resource leaks
  if (cleanupInterval) clearInterval(cleanupInterval);
  if (statusInterval) clearInterval(statusInterval);
  if (documentInterval) clearInterval(documentInterval);

  process.exit(0);
});

main().catch(console.error);
