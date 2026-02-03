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
import { exec } from 'child_process';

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
  
  console.log(`\n🔔 Triggering ${agentName} for task: ${taskTitle}`);
  
  try {
    // More explicit, action-oriented message
    const desc = taskDescription ? taskDescription.substring(0, 500) : taskTitle;
    const creatorMention = creatorName ? `@${creatorName}` : "the task creator";
    
    const message = `URGENT: You have been assigned task "${taskTitle}". 

EXECUTE THESE COMMANDS NOW:

Step 1: Mark task as in progress
\`\`\`
mc task ${taskId} --status in_progress --agent ${agentId}
\`\`\`

Step 2: Read the task details  
\`\`\`
mc task ${taskId}
\`\`\`

Step 3: Do the work. Task description: ${desc}

Step 4: Post your COMPLETE DETAILED results in ONE message:
\`\`\`
mc message --task ${taskId} --content "## Detailed Analysis Results

### Findings
[List EVERY finding with specifics - file names, line numbers, code snippets]

### Code Examples  
[Include actual code blocks showing issues and fixes]

### Recommendations
[Numbered list with priority and specific actions]

${creatorMention} - Analysis complete!" --agent ${agentId}
\`\`\`

Step 5: Mark as done
\`\`\`
mc task ${taskId} --status done --agent ${agentId}
\`\`\`

⚠️ CRITICAL RULES:
1. Put ALL details in ONE message - do NOT say "see above" or "available on request"
2. Include actual code snippets, file paths, and line numbers
3. The message IS the deliverable - there is no separate report
4. @mention ${creatorMention} at the end so they get notified

START NOW.`;

    // Use gateway (not --local) for better reliability
    const cmd = `openclaw agent --agent ${agentId} --message "${message.replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;
    
    exec(cmd, { 
      timeout: 180000, // 3 minutes
      shell: '/bin/bash'
    }, (err) => {
      // Remove from running set when done
      runningAgents.delete(agentId);
      
      if (err) {
        console.error(`   ❌ Agent ${agentName} error:`, err.message.split('\n')[0]);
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

async function handleMention(mentionedAgentIds: string[], taskId: string, taskTitle: string, content: string) {
  for (const agentId of mentionedAgentIds) {
    const agent = agents.get(agentId);
    if (!agent) continue;
    
    if (!shouldTrigger(taskId, agentId)) {
      continue;
    }
    
    markTriggered(taskId, agentId);
    
    console.log(`\n🔔 Triggering ${agent.name} for mention in: ${taskTitle}`);
    const agentNameLower = agent.name.toLowerCase();
    
    // Special handling for Jarvis - trigger via Telegram channel so he can reply
    if (agentNameLower === 'jarvis') {
      console.log(`   📱 Triggering Jarvis via Telegram to reply with results`);
      
      const message = `TASK COMPLETE NOTIFICATION:

Task "${taskTitle}" has been completed by another agent who @mentioned you.

YOUR ACTIONS:
1. Read the task messages to see the results:
   mc messages --task ${taskId}

2. Summarize the key findings for the user

3. Your response will be sent to the user on Telegram automatically

Be concise but include the important findings. The user is waiting for your summary.`;
      
      runningAgents.add(agentNameLower);
      
      // Use --channel telegram --reply-to to make Jarvis reply on Telegram
      // --deliver ensures the response is sent back to Telegram
      const cmd = `openclaw agent --agent jarvis --channel telegram --reply-to 433638384 --deliver --message "${message.replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;
      
      exec(cmd, { timeout: 180000, shell: '/bin/bash' }, (err) => {
        runningAgents.delete(agentNameLower);
        if (err) {
          console.error(`   ❌ Failed to trigger Jarvis:`, err.message);
        } else {
          console.log(`   ✅ Jarvis replied on Telegram`);
        }
      });
      
      console.log(`   → Jarvis triggered via Telegram`);
      continue;
    }
    
    // For other agents, trigger them normally
    const message = `You were mentioned in task "${taskTitle}": "${content.substring(0, 100)}". Check it: mc task ${taskId}`;
    
    runningAgents.add(agentNameLower);
    
    const cmd = `source ~/.openclaw/.gateway-token && export OPENCLAW_GATEWAY_TOKEN && openclaw agent --agent ${agentNameLower} --message "${message.replace(/"/g, '\\"').replace(/\n/g, '\\n')}" --local`;
    
    exec(cmd, { timeout: 120000, shell: '/bin/bash' }, () => {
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
        if (task.assignee_ids?.length > 0) {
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
        
        // Only trigger if status changed TO 'assigned' (not from assigned to something else)
        if (oldTask.status !== 'assigned' && newTask.status === 'assigned') {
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

async function main() {
  console.log('🚀 Agent Daemon starting...');
  console.log(`   Supabase: ${SUPABASE_URL}`);
  console.log(`   Mode: Direct agent trigger (with loop prevention)`);
  console.log(`   Cooldown: ${TRIGGER_COOLDOWN / 1000}s per task/agent`);
  
  await loadAgents();
  await setupRealtimeListeners();
  startCleanup();
  
  console.log('\n✅ Watching for task assignments...\n');
}

process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down...');
  process.exit(0);
});

main().catch(console.error);
