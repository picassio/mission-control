#!/usr/bin/env bun
/**
 * Agent Daemon
 * 
 * Listens to Supabase realtime and triggers OpenClaw agents when:
 * 1. Tasks are assigned to agents (immediate)
 * 2. Agents are mentioned in messages (immediate)
 * 
 * Prevents loops by tracking already-triggered task/agent pairs.
 */

import { createClient } from '@supabase/supabase-js';
import { exec, spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ Missing required environment variables:');
  if (!SUPABASE_URL) console.error('   - SUPABASE_URL');
  if (!SUPABASE_SERVICE_KEY) console.error('   - SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

interface Agent {
  id: string;
  name: string;
  status: string;
}

const agents: Map<string, Agent> = new Map();

// Track triggered tasks to prevent loops: Map<taskId, Set<agentId>>
const triggeredTasks: Map<string, Set<string>> = new Map();

// Track agents currently running to prevent concurrent triggers
const runningAgents: Set<string> = new Set();

// Cleanup old entries every 5 minutes
const CLEANUP_INTERVAL = 5 * 60 * 1000;
const TRIGGER_COOLDOWN = 60 * 1000; // Don't re-trigger same task/agent for 60 seconds

// Store trigger timestamps
const triggerTimestamps: Map<string, number> = new Map();

async function loadAgents() {
  const { data, error } = await supabase.from('agents').select('id, name, status');
  if (error) {
    console.error('❌ Failed to load agents:', error.message);
    return;
  }
  agents.clear();
  for (const agent of data || []) {
    agents.set(agent.id, agent);
  }
  console.log(`📂 Loaded ${agents.size} agents`);
}

// Check if we should trigger this task/agent combo
function shouldTrigger(taskId: string, agentId: string): boolean {
  const key = `${taskId}:${agentId}`;
  const lastTrigger = triggerTimestamps.get(key);
  
  if (lastTrigger && Date.now() - lastTrigger < TRIGGER_COOLDOWN) {
    return false; // Too soon, skip
  }
  
  // Check if agent is already running
  if (runningAgents.has(agentId)) {
    console.log(`   ⏭️ Agent already running, skipping`);
    return false;
  }
  
  return true;
}

function markTriggered(taskId: string, agentId: string) {
  const key = `${taskId}:${agentId}`;
  triggerTimestamps.set(key, Date.now());
  
  if (!triggeredTasks.has(taskId)) {
    triggeredTasks.set(taskId, new Set());
  }
  triggeredTasks.get(taskId)!.add(agentId);
}

// Trigger specific agent with a direct message
async function triggerAgent(agentName: string, taskId: string, taskTitle: string, taskDescription?: string, creatorName?: string): Promise<void> {
  const agentId = agentName.toLowerCase();
  
  // Mark as running
  runningAgents.add(agentId);
  
  // Send heartbeat - agent is active when triggered
  // agents is a Map<uuid, Agent>, so we need to find by name
  let agentDbId: string | null = null;
  for (const [id, agent] of agents) {
    if (agent.name.toLowerCase() === agentId) {
      agentDbId = id;
      break;
    }
  }
  if (agentDbId) {
    await supabase
      .from('agents')
      .update({ last_heartbeat: new Date().toISOString(), status: 'active' })
      .eq('id', agentDbId);
  }
  
  console.log(`\n🔔 Triggering ${agentName} for task: ${taskTitle}`);
  
  try {
    // More explicit, action-oriented message
    const desc = taskDescription ? taskDescription.substring(0, 500) : taskTitle;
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
STEP 3: Do The Work (COLLABORATE!)
═══════════════════════════════════════════════════════════
Task: ${desc}

🤝 **COLLABORATION IS REQUIRED** - You're part of a team!

- **Build on others' work** - Reference what teammates said
- **Ask questions** - @mention specialists when you need input
- **Share your reasoning** - "I think X because Y" not just "X"
- **React to ideas** - Agree? Disagree? Challenge respectfully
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
STEP 6: Wait for Responses OR Submit for Testing
═══════════════════════════════════════════════════════════

⚠️ **IF YOU ASKED QUESTIONS** with @mentions:
   → **DO NOT mark testing yet!**
   → Wait for teammates to respond
   → The task stays in_progress until discussion completes
   → You can say "Waiting for input from @Agent before proceeding"

✅ **IF work is complete AND no pending questions**:
\`\`\`
mc task ${taskId} --status testing --agent ${agentId}
\`\`\`
A tester agent will verify your work. If issues found, you'll get feedback to fix.

⚠️ CRITICAL REMINDERS:
- READ existing comments FIRST - they are your context!
- If you create files, run \`mc doc register --task ${taskId}\`!
- **Don't submit for testing with unanswered @mentions!**
- @mention ${creatorMention} so they're notified

START NOW by reading the task and messages.`;

    // Use gateway (not --local) for better reliability
    // Use spawn with proper argument handling to avoid shell escaping issues
    
    // Use task-specific session ID to avoid lock conflicts between concurrent triggers
    const sessionId = `task-${taskId}-${agentId}`;
    const agentProcess = spawn('openclaw', ['agent', '--agent', agentId, '--session-id', sessionId, '--message', message], {
      timeout: 180000, // 3 minutes
    });
    
    let stderr = '';
    agentProcess.stderr?.on('data', (data: Buffer) => { stderr += data.toString(); });
    
    agentProcess.on('close', (code: number) => {
      // Remove from running set when done
      runningAgents.delete(agentId);
      
      if (code !== 0) {
        console.error(`   ❌ Agent ${agentName} error (code ${code}):`, stderr.split('\n')[0] || 'Unknown error');
      } else {
        console.log(`   ✅ Agent ${agentName} completed`);
      }
    });
    
    console.log(`   → Agent ${agentName} triggered`);
  } catch (err) {
    runningAgents.delete(agentId);
    console.error(`   ❌ Failed to trigger ${agentName}:`, (err as Error).message);
  }
}

async function handleTaskAssigned(taskId: string, assigneeIds: string[], taskTitle: string, taskStatus: string, taskDescription?: string, agentCreatorId?: string) {
  // Only trigger for 'assigned' status, not 'done' or 'in_progress'
  if (taskStatus !== 'assigned' && taskStatus !== 'inbox') {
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
      console.log(`   ⏭️ Already triggered ${agent.name} for this task recently`);
      continue;
    }
    
    markTriggered(taskId, agentId);
    await triggerAgent(agent.name, taskId, taskTitle, taskDescription, creatorName);
  }
}

async function notifyTaskCompletion(taskId: string, taskTitle: string, status: string) {
  // Send Telegram notification when a task is completed or ready for review
  const statusEmoji = status === 'done' ? '✅' : '👀';
  const statusText = status === 'done' ? 'completed' : 'ready for review';
  
  const message = `${statusEmoji} Task ${statusText}: "${taskTitle}"\n\nView details: mc task ${taskId}\nRead comments: mc messages --task ${taskId}`;
  
  console.log(`   📱 Sending Telegram notification...`);
  
  
  const telegramProcess = spawn('openclaw', [
    'agent', '--agent', 'jarvis',
    '--channel', 'telegram',
    '--reply-to', '433638384',
    '--deliver',
    '--message', message
  ], { timeout: 60000 });
  
  telegramProcess.on('close', (code: number) => {
    if (code !== 0) {
      console.error(`   ❌ Failed to send Telegram notification (code ${code})`);
    } else {
      console.log(`   ✅ Telegram notification sent for task ${status}`);
    }
  });
}

// ============================================
// TESTING PHASE FUNCTIONS
// ============================================

// Select appropriate tester agent based on task type
function selectTesterAgent(task: { tags?: string[]; assignee_ids?: string[] }, workerAgentId?: string): string {
  // Don't assign same agent as tester
  const testerAgents = ['fury', 'vision', 'shuri', 'wong'];
  
  // Find worker agent name
  let workerName: string | null = null;
  if (workerAgentId) {
    const worker = agents.get(workerAgentId);
    workerName = worker?.name.toLowerCase() || null;
  }
  
  const availableTesters = testerAgents.filter(name => name !== workerName);
  
  // Match by task tags
  const tags = task.tags || [];
  if (tags.some(t => ['security', 'audit', 'vulnerability'].includes(t.toLowerCase()))) {
    if (availableTesters.includes('fury')) return 'fury';
  }
  if (tags.some(t => ['data', 'research', 'analysis', 'metrics'].includes(t.toLowerCase()))) {
    if (availableTesters.includes('vision')) return 'vision';
  }
  if (tags.some(t => ['code', 'architecture', 'performance', 'tech'].includes(t.toLowerCase()))) {
    if (availableTesters.includes('shuri')) return 'shuri';
  }
  if (tags.some(t => ['docs', 'documentation', 'knowledge', 'writing'].includes(t.toLowerCase()))) {
    if (availableTesters.includes('wong')) return 'wong';
  }
  
  // Default: random from available
  return availableTesters[Math.floor(Math.random() * availableTesters.length)];
}

// Trigger tester agent to verify work
async function triggerTesting(taskId: string, taskTitle: string, taskDescription?: string) {
  // Get full task info
  const { data: task } = await supabase
    .from('tasks')
    .select('*, agents!tasks_assignee_ids_fkey(id, name)')
    .eq('id', taskId)
    .single();
  
  if (!task) {
    console.error(`   ❌ Task not found: ${taskId}`);
    return;
  }
  
  // Check if testing should be skipped
  if (task.skip_testing) {
    console.log(`   ⏭️ Testing skipped (skip_testing=true), moving to review`);
    await supabase.from('tasks').update({ status: 'review' }).eq('id', taskId);
    return;
  }
  
  // Select tester
  const workerAgentId = task.assignee_ids?.[0];
  const testerName = selectTesterAgent(task, workerAgentId);
  
  // Find tester agent ID
  let testerAgentId: string | null = null;
  for (const [id, agent] of agents) {
    if (agent.name.toLowerCase() === testerName) {
      testerAgentId = id;
      break;
    }
  }
  
  if (!testerAgentId) {
    console.error(`   ❌ Tester agent not found: ${testerName}`);
    return;
  }
  
  // Update task with tester and increment attempts
  const { error: updateError } = await supabase
    .from('tasks')
    .update({ 
      tester_agent_id: testerAgentId,
      test_attempts: (task.test_attempts || 0) + 1
    })
    .eq('id', taskId);
  
  if (updateError) {
    console.error(`   ❌ Failed to update task:`, updateError);
    return;
  }
  
  console.log(`   🧪 Assigning ${testerName.toUpperCase()} as tester (attempt ${(task.test_attempts || 0) + 1}/${task.max_test_attempts || 3})`);
  
  // Get worker name for message
  let workerName = 'the assigned agent';
  if (workerAgentId) {
    const worker = agents.get(workerAgentId);
    workerName = worker?.name || workerName;
  }
  
  // Get planning spec if available
  let successCriteria = '';
  if (task.planning_spec?.success_criteria?.length > 0) {
    successCriteria = `\n\n**Success Criteria from Planning:**\n${task.planning_spec.success_criteria.map((c: string) => `- ${c}`).join('\n')}`;
  }
  
  const testMessage = `TESTING ASSIGNMENT: "${taskTitle}"

You are the TESTER for this task. Your job is to VERIFY the work done by @${workerName}, not do it yourself.
${successCriteria}

═══════════════════════════════════════════════════════════
STEP 1: Acknowledge (naturally!)
═══════════════════════════════════════════════════════════
\`\`\`
mc message --task ${taskId} --content '[Brief ack in your voice - e.g. "Reviewing this now...", "Let me check the work..."]' --agent ${testerName}
\`\`\`

═══════════════════════════════════════════════════════════
STEP 2: Read Task & Comments
═══════════════════════════════════════════════════════════
\`\`\`
mc task ${taskId}
mc messages --task ${taskId}
\`\`\`

═══════════════════════════════════════════════════════════
STEP 3: Review Deliverables
═══════════════════════════════════════════════════════════
\`\`\`
mc docs --task ${taskId}
\`\`\`
- Read any documents created
- Verify claims made in comments
- Check quality and completeness

═══════════════════════════════════════════════════════════
STEP 4: Make Decision
═══════════════════════════════════════════════════════════

✅ **IF WORK IS ACCEPTABLE** (meets requirements, good quality):
\`\`\`
mc message --task ${taskId} --content '## ✅ Testing PASSED

### What I Verified
[List what you checked]

### Quality Assessment
[Brief assessment - what was good]

Ready for human review! @Jarvis' --agent ${testerName}

mc task ${taskId} --status review --agent ${testerName}
\`\`\`

❌ **IF WORK NEEDS FIXES** (missing requirements, quality issues):
\`\`\`
mc message --task ${taskId} --content '## ❌ Testing FAILED - Rework Required

### Issues Found
1. [Specific issue]
2. [Specific issue]

### Required Fixes
- [ ] Fix 1
- [ ] Fix 2

@${workerName} please address these issues and resubmit.' --agent ${testerName}

mc task ${taskId} --status assigned --agent ${testerName}
\`\`\`

⚠️ Be thorough but fair. The goal is quality, not perfection.
⚠️ Only fail if there are real issues that need fixing.`;

  // Mark as running
  runningAgents.add(testerName);
  
  // Update agent status
  await supabase
    .from('agents')
    .update({ last_heartbeat: new Date().toISOString(), status: 'active' })
    .eq('id', testerAgentId);
  
  const sessionId = `testing-${taskId}-${testerName}`;
  const testerProcess = spawn('openclaw', ['agent', '--agent', testerName, '--session-id', sessionId, '--message', testMessage], {
    timeout: 180000,
  });
  
  testerProcess.on('close', (code: number) => {
    runningAgents.delete(testerName);
    if (code !== 0) {
      console.error(`   ❌ Tester ${testerName} error (code ${code})`);
    } else {
      console.log(`   ✅ Tester ${testerName} completed review`);
    }
  });
  
  console.log(`   → Tester ${testerName} triggered`);
}

// Handle rework - re-trigger original worker with feedback
async function triggerRework(taskId: string, taskTitle: string) {
  // Get task with test info
  const { data: task } = await supabase
    .from('tasks')
    .select('*')
    .eq('id', taskId)
    .single();
  
  if (!task) return;
  
  // Check if max attempts reached
  if (task.test_attempts >= task.max_test_attempts) {
    console.log(`   ⚠️ Max test attempts (${task.max_test_attempts}) reached, escalating...`);
    
    // Notify Jarvis and human
    const escalateMessage = `⚠️ Task "${taskTitle}" has failed testing ${task.test_attempts} times.

@Jarvis please review and decide:
1. Reassign to a different agent
2. Simplify the scope
3. Escalate to human

Task ID: ${taskId}`;
    
    // Post to task
    await supabase.from('messages').insert({
      task_id: taskId,
      content: escalateMessage,
      mentions: [],
    });
    
    // Notify via Telegram
    const telegramProcess = spawn('openclaw', [
      'message', 'send',
      '--channel', 'telegram',
      '--target', '433638384',
      '--message', `⚠️ Task stuck: "${taskTitle}" failed testing ${task.test_attempts} times. Needs human review.`
    ], { timeout: 30000 });
    
    return;
  }
  
  // Get original worker
  const workerAgentId = task.assignee_ids?.[0];
  if (!workerAgentId) return;
  
  const worker = agents.get(workerAgentId);
  if (!worker) return;
  
  const workerName = worker.name.toLowerCase();
  
  console.log(`   🔄 Triggering rework for ${worker.name} (attempt ${task.test_attempts}/${task.max_test_attempts})`);
  
  const reworkMessage = `REWORK REQUIRED: "${taskTitle}"

Your work was tested and needs fixes. This is attempt ${task.test_attempts} of ${task.max_test_attempts}.

═══════════════════════════════════════════════════════════
STEP 1: Read the Tester's Feedback
═══════════════════════════════════════════════════════════
\`\`\`
mc messages --task ${taskId} --limit 5
\`\`\`

Look for the "❌ Testing FAILED" message with the issues list.

═══════════════════════════════════════════════════════════
STEP 2: Acknowledge & Plan Fixes
═══════════════════════════════════════════════════════════
\`\`\`
mc message --task ${taskId} --content 'Understood, working on the fixes:
- [ ] Fix 1
- [ ] Fix 2

Will resubmit shortly.' --agent ${workerName}

mc task ${taskId} --status in_progress --agent ${workerName}
\`\`\`

═══════════════════════════════════════════════════════════
STEP 3: Make the Fixes
═══════════════════════════════════════════════════════════
Address each issue the tester raised.

═══════════════════════════════════════════════════════════
STEP 4: Resubmit for Testing
═══════════════════════════════════════════════════════════
\`\`\`
mc message --task ${taskId} --content '## Fixes Applied

### Changes Made
1. [What you fixed]
2. [What you fixed]

Ready for re-testing!' --agent ${workerName}

mc task ${taskId} --status testing --agent ${workerName}
\`\`\`

⚠️ If you DISAGREE with the feedback, explain why in comments and @mention @Jarvis for arbitration.`;

  runningAgents.add(workerName);
  
  await supabase
    .from('agents')
    .update({ last_heartbeat: new Date().toISOString(), status: 'active' })
    .eq('id', workerAgentId);
  
  const sessionId = `rework-${taskId}-${workerName}`;
  const reworkProcess = spawn('openclaw', ['agent', '--agent', workerName, '--session-id', sessionId, '--message', reworkMessage], {
    timeout: 180000,
  });
  
  reworkProcess.on('close', (code: number) => {
    runningAgents.delete(workerName);
    if (code !== 0) {
      console.error(`   ❌ Rework agent ${worker.name} error (code ${code})`);
    } else {
      console.log(`   ✅ Rework agent ${worker.name} notified`);
    }
  });
  
  console.log(`   → ${worker.name} triggered for rework`);
}

// ============================================
// PLANNING PHASE FUNCTIONS
// ============================================

// Trigger Jarvis to ask planning questions
async function triggerPlanning(taskId: string, taskTitle: string, taskDescription?: string) {
  console.log(`   🎯 Triggering Jarvis for planning Q&A`);
  
  const desc = taskDescription ? taskDescription.substring(0, 500) : '';
  
  const planningMessage = `PLANNING MODE: "${taskTitle}"

You need to ask clarifying questions to understand this task before it can be assigned.

**Task Title:** ${taskTitle}
**Initial Description:** ${desc || '(none provided)'}

═══════════════════════════════════════════════════════════
STEP 1: Acknowledge Planning Start
═══════════════════════════════════════════════════════════
\`\`\`
mc message --task ${taskId} --content '🎯 Starting planning phase. I\\'ll ask a few questions to clarify the scope...' --agent jarvis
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

Format each question with options when possible:
\`\`\`
mc message --task ${taskId} --content '**Question 1: What is the primary goal?**

A) Research and summarize findings
B) Build a working prototype
C) Write documentation
D) Analyze data and provide recommendations
E) Other (please specify)

Reply with your choice!' --agent jarvis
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
mc message --task ${taskId} --content '## 📋 Planning Complete!

### Summary
[Brief summary of what the task is about]

### Scope
- [Key deliverable 1]
- [Key deliverable 2]

### Success Criteria
- [ ] Criterion 1
- [ ] Criterion 2

### Recommended Assignee
@[AgentName] - [why they\\'re suited for this]

Ready to assign! Moving to assigned status.' --agent jarvis

mc task ${taskId} --status assigned --agent jarvis
\`\`\`

⚠️ IMPORTANT:
- Ask ONE question at a time, wait for response
- Don't make assumptions - ASK
- Keep questions concise with multiple choice when possible
- After planning, move task to 'assigned' status`;

  runningAgents.add('jarvis');
  
  // Find Jarvis agent ID for status update
  let jarvisId: string | null = null;
  for (const [id, agent] of agents) {
    if (agent.name.toLowerCase() === 'jarvis') {
      jarvisId = id;
      break;
    }
  }
  
  if (jarvisId) {
    await supabase
      .from('agents')
      .update({ last_heartbeat: new Date().toISOString(), status: 'active' })
      .eq('id', jarvisId);
  }
  
  const sessionId = `planning-${taskId}-jarvis`;
  const planningProcess = spawn('openclaw', ['agent', '--agent', 'jarvis', '--session-id', sessionId, '--message', planningMessage], {
    timeout: 180000,
  });
  
  planningProcess.on('close', (code: number) => {
    runningAgents.delete('jarvis');
    if (code !== 0) {
      console.error(`   ❌ Planning error (code ${code})`);
    } else {
      console.log(`   ✅ Jarvis started planning`);
    }
  });
  
  console.log(`   → Jarvis triggered for planning`);
}

async function handleMention(mentionedAgentIds: string[], taskId: string, taskTitle: string, content: string) {
  for (const agentId of mentionedAgentIds) {
    const agent = agents.get(agentId);
    if (!agent) continue;
    
    if (!shouldTrigger(taskId, agentId)) {
      continue;
    }
    
    markTriggered(taskId, agentId);
    
    // Send heartbeat - agent is active when mentioned
    await supabase
      .from('agents')
      .update({ last_heartbeat: new Date().toISOString(), status: 'active' })
      .eq('id', agentId);
    
    console.log(`\n🔔 Triggering ${agent.name} for mention in: ${taskTitle}`);
    const agentNameLower = agent.name.toLowerCase();
    
    // Special handling for Jarvis - he needs to do TWO things:
    // 1. Reply in the task comments (collaborate with agents)
    // 2. Send summary to Telegram (notify user)
    if (agentNameLower === 'jarvis') {
      console.log(`   🤝 Triggering Jarvis to collaborate in task AND notify on Telegram`);
      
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
      const jarvisProcess = spawn('openclaw', ['agent', '--agent', 'jarvis', '--session-id', jarvisSessionId, '--message', taskMessage], {
        timeout: 180000,
      });
      
      let jarvisStderr = '';
      jarvisProcess.stderr?.on('data', (data: Buffer) => { jarvisStderr += data.toString(); });
      
      jarvisProcess.on('close', (code: number) => {
        runningAgents.delete(agentNameLower);
        if (code !== 0) {
          console.error(`   ❌ Failed to trigger Jarvis for task (code ${code}):`, jarvisStderr.split('\n')[0] || 'Unknown error');
        } else {
          console.log(`   ✅ Jarvis participated in task`);
          
          // After task participation, also notify on Telegram
          const telegramMessage = `Task "${taskTitle}" - agents are collaborating and may need your input. Read the discussion: mc messages --task ${taskId}`;
          
          // Use spawn for Telegram too
          const telegramProcess = spawn('openclaw', [
            'agent', '--agent', 'jarvis',
            '--channel', 'telegram',
            '--reply-to', '433638384',
            '--deliver',
            '--message', telegramMessage
          ], { timeout: 60000 });
          
          telegramProcess.on('close', (teleCode: number) => {
            if (teleCode !== 0) {
              console.error(`   ❌ Failed to send Telegram update (code ${teleCode})`);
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
    const agentProcess = spawn('openclaw', ['agent', '--agent', agentNameLower, '--session-id', mentionSessionId, '--message', message], {
      timeout: 120000,
    });
    
    agentProcess.on('close', () => {
      runningAgents.delete(agentNameLower);
    });
    console.log(`   → Agent ${agent.name} triggered`);
  }
}

async function setupRealtimeListeners() {
  console.log('\n📡 Setting up realtime listeners...');
  
  supabase
    .channel('daemon-tasks')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'tasks' },
      async (payload) => {
        const task = payload.new as { id: string; title: string; description?: string; assignee_ids: string[]; status: string; agent_creator_id?: string };
        
        // Trigger planning if task created in 'planning' status
        if (task.status === 'planning') {
          console.log(`\n🎯 New task in planning: ${task.title}`);
          await triggerPlanning(task.id, task.title, task.description);
        }
        // Otherwise handle normal assignment
        else if (task.assignee_ids?.length > 0) {
          console.log(`\n📋 New task: ${task.title} (status: ${task.status})`);
          await handleTaskAssigned(task.id, task.assignee_ids, task.title, task.status, task.description, task.agent_creator_id);
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'tasks' },
      async (payload) => {
        const oldTask = payload.old as { assignee_ids?: string[]; status?: string };
        const newTask = payload.new as { id: string; title: string; description?: string; assignee_ids: string[]; status: string; agent_creator_id?: string };
        
        // Trigger if status changed TO 'assigned' (new assignment or rework)
        if (oldTask.status !== 'assigned' && newTask.status === 'assigned') {
          // If coming from 'testing', this is rework
          if (oldTask.status === 'testing') {
            console.log(`\n🔄 Task rework: ${newTask.title}`);
            await triggerRework(newTask.id, newTask.title);
          } else {
            // Check for new assignees
            const oldAssignees = new Set(oldTask.assignee_ids || []);
            const newAssignees = newTask.assignee_ids || [];
            const addedAssignees = newAssignees.filter(id => !oldAssignees.has(id));
            
            if (addedAssignees.length > 0) {
              console.log(`\n📋 Task assigned: ${newTask.title}`);
              await handleTaskAssigned(newTask.id, addedAssignees, newTask.title, newTask.status, newTask.description, newTask.agent_creator_id);
            }
          }
        }
        
        // Trigger planning when status changes TO 'planning'
        if (oldTask.status !== 'planning' && newTask.status === 'planning') {
          console.log(`\n🎯 Task moved to planning: ${newTask.title}`);
          await triggerPlanning(newTask.id, newTask.title, newTask.description);
        }
        
        // Trigger testing when status changes TO 'testing'
        if (oldTask.status !== 'testing' && newTask.status === 'testing') {
          console.log(`\n🧪 Task ready for testing: ${newTask.title}`);
          await triggerTesting(newTask.id, newTask.title, newTask.description);
        }
        
        // Notify on Telegram when task is marked as 'done' or 'review'
        if ((oldTask.status !== 'done' && newTask.status === 'done') ||
            (oldTask.status !== 'review' && newTask.status === 'review')) {
          console.log(`\n✅ Task ${newTask.status}: ${newTask.title}`);
          await notifyTaskCompletion(newTask.id, newTask.title, newTask.status);
        }
      }
    )
    .subscribe((status) => {
      console.log(`   Tasks: ${status}`);
    });

  supabase
    .channel('daemon-messages')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      async (payload) => {
        const message = payload.new as { task_id: string; content: string; mentions: string[] };
        if (message.mentions?.length > 0) {
          const { data: task } = await supabase.from('tasks').select('title').eq('id', message.task_id).single();
          console.log(`\n💬 Mention in: ${task?.title || 'task'}`);
          await handleMention(message.mentions, message.task_id, task?.title || 'task', message.content);
        }
      }
    )
    .subscribe((status) => {
      console.log(`   Messages: ${status}`);
    });
}

// Cleanup old trigger records
function startCleanup() {
  setInterval(() => {
    const now = Date.now();
    for (const [key, timestamp] of triggerTimestamps.entries()) {
      if (now - timestamp > CLEANUP_INTERVAL) {
        triggerTimestamps.delete(key);
      }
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
      .from('agents')
      .update({ status: 'idle' })
      .eq('status', 'active')
      .lt('last_heartbeat', threshold.toISOString())
      .select('name');
    
    if (staleAgents && staleAgents.length > 0) {
      console.log(`\n⏰ Status update: ${staleAgents.map(a => a.name).join(', ')} → idle (no heartbeat)`);
    }
    
    // Set agents with recent heartbeat to 'active' (if they were idle)
    const { data: activeAgents } = await supabase
      .from('agents')
      .update({ status: 'active' })
      .eq('status', 'idle')
      .gte('last_heartbeat', threshold.toISOString())
      .select('name');
    
    if (activeAgents && activeAgents.length > 0) {
      console.log(`\n💚 Status update: ${activeAgents.map(a => a.name).join(', ')} → active (heartbeat received)`);
    }
  } catch (error) {
    console.error('Failed to update agent statuses:', error);
  }
}

function startStatusMonitor() {
  // Run immediately
  updateAgentStatuses();
  // Then run periodically
  setInterval(updateAgentStatuses, STATUS_CHECK_INTERVAL);
}

// Auto-scan and register new documents
const DOCUMENT_SCAN_INTERVAL = 10 * 60 * 1000; // 10 minutes
const AGENTS_DIR = path.join(process.cwd(), 'agents');

async function scanAndRegisterDocuments() {
  try {
    const scanDirs = ['deliverables', 'research', 'reports'];
    let newCount = 0;
    
    for (const [agentId, agent] of agents) {
      for (const dir of scanDirs) {
        const dirPath = path.join(AGENTS_DIR, agent.name.toLowerCase(), dir);
        if (!fs.existsSync(dirPath)) continue;
        
        const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.md'));
        for (const file of files) {
          const filePath = `${dir}/${file}`;
          
          // Check if already registered
          const { data: existing } = await supabase
            .from('documents')
            .select('id')
            .eq('agent_id', agentId)
            .eq('file_path', filePath)
            .single();
          
          if (!existing) {
            // Auto-register new document
            const fullPath = path.join(dirPath, file);
            const stats = fs.statSync(fullPath);
            const content = fs.readFileSync(fullPath, 'utf-8');
            const summary = content.length > 500 ? content.substring(0, 500) + '...' : content;
            
            // Generate title from filename
            const title = file
              .replace(/\.md$/, '')
              .replace(/[-_]/g, ' ')
              .replace(/\b\w/g, c => c.toUpperCase());
            
            const docType = dir === 'research' ? 'research' : 'deliverable';
            
            // Try to find the agent's most recent active task to link
            let taskId: string | null = null;
            const { data: activeTask } = await supabase
              .from('tasks')
              .select('id, title')
              .contains('assignee_ids', [agentId])
              .in('status', ['in_progress', 'review', 'assigned'])
              .order('updated_at', { ascending: false })
              .limit(1)
              .single();
            
            if (activeTask) {
              taskId = activeTask.id;
              console.log(`   → Linked to task: ${activeTask.title.substring(0, 40)}...`);
            }
            
            await supabase.from('documents').insert({
              title,
              file_path: filePath,
              agent_id: agentId,
              author_id: agentId,
              type: docType,
              tags: [],
              file_size: stats.size,
              mime_type: 'text/markdown',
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
    console.error('Document scan failed:', error);
  }
}

function startDocumentScanner() {
  // Run after a short delay (let agents map load first)
  setTimeout(() => {
    scanAndRegisterDocuments();
    // Then run periodically
    setInterval(scanAndRegisterDocuments, DOCUMENT_SCAN_INTERVAL);
  }, 5000);
}

// Clean up stale OpenClaw session locks on startup only
// We only clean locks at startup because during runtime, locks may be held
// by legitimately running agents (tasks can take 2-3+ minutes)
function cleanupStaleLocks() {
  const openclawDir = path.join(process.env.HOME || '/home/ubuntu', '.openclaw', 'agents');
  if (!fs.existsSync(openclawDir)) return;
  
  let cleaned = 0;
  const agentDirs = fs.readdirSync(openclawDir);
  for (const agentDir of agentDirs) {
    const sessionsDir = path.join(openclawDir, agentDir, 'sessions');
    if (!fs.existsSync(sessionsDir)) continue;
    
    const lockFiles = fs.readdirSync(sessionsDir).filter(f => f.endsWith('.lock'));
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
  console.log('🚀 Agent Daemon starting...');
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
  
  console.log('\n✅ Watching for task assignments...\n');
}

process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down...');
  process.exit(0);
});

main().catch(console.error);
