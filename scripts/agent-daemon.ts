#!/usr/bin/env bun
/**
 * Agent Daemon
 * 
 * Automatically triggers AI agents when:
 * 1. Tasks are assigned to them
 * 2. They are mentioned in messages
 * 3. Heartbeat schedule triggers (every 15 min)
 * 
 * Usage: bun run scripts/agent-daemon.ts
 */

import { createClient } from '@supabase/supabase-js';
import { spawn } from 'child_process';

// Configuration from environment
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'http://10.88.1.28:8000';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIiwiaXNzIjoic3VwYWJhc2UiLCJpYXQiOjE3MDAwMDAwMDAsImV4cCI6MTkwMDAwMDAwMH0.Dp44laFoxzcS7FruWLw6vYVBawo-UKtIZeO5Bmf0ZAs';

const HEARTBEAT_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes
const OPENCLAW_SCRIPT = './scripts/openclaw-agent.sh';

// Create Supabase client with service role (bypasses RLS)
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// Agent cache
interface Agent {
  id: string;
  name: string;
  status: string;
  session_key: string;
}

let agents: Map<string, Agent> = new Map();

// Load agents from database
async function loadAgents() {
  const { data, error } = await supabase.from('agents').select('*');
  if (error) {
    console.error('Failed to load agents:', error);
    return;
  }
  
  agents.clear();
  for (const agent of data) {
    agents.set(agent.id, agent);
    console.log(`  Loaded agent: ${agent.name} (${agent.id})`);
  }
}

// Trigger an agent via OpenClaw
async function triggerAgent(agentName: string, message: string): Promise<void> {
  console.log(`\n🤖 Triggering ${agentName}: ${message.substring(0, 100)}...`);
  
  return new Promise((resolve, reject) => {
    const proc = spawn(OPENCLAW_SCRIPT, [agentName.toLowerCase(), message], {
      cwd: process.cwd(),
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 120000, // 2 minute timeout
    });
    
    let output = '';
    let errorOutput = '';
    
    proc.stdout?.on('data', (data) => {
      output += data.toString();
    });
    
    proc.stderr?.on('data', (data) => {
      errorOutput += data.toString();
    });
    
    proc.on('close', (code) => {
      if (code === 0) {
        console.log(`✅ ${agentName} completed task`);
        if (output) console.log(`   Output: ${output.substring(0, 200)}`);
        resolve();
      } else {
        console.error(`❌ ${agentName} failed (code ${code})`);
        if (errorOutput) console.error(`   Error: ${errorOutput.substring(0, 200)}`);
        reject(new Error(`Agent ${agentName} failed with code ${code}`));
      }
    });
    
    proc.on('error', (err) => {
      console.error(`❌ Failed to spawn ${agentName}:`, err.message);
      reject(err);
    });
  });
}

// Handle task assignment
async function handleTaskAssigned(taskId: string, assigneeIds: string[]) {
  // Get task details
  const { data: task, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('id', taskId)
    .single();
  
  if (error || !task) {
    console.error('Failed to get task:', error);
    return;
  }
  
  // Only process tasks that are newly assigned (not already in progress)
  if (task.status !== 'assigned') {
    console.log(`  Task ${taskId} status is ${task.status}, skipping`);
    return;
  }
  
  // Trigger each assigned agent
  for (const agentId of assigneeIds) {
    const agent = agents.get(agentId);
    if (!agent) {
      console.warn(`  Unknown agent ID: ${agentId}`);
      continue;
    }
    
    const message = `
You have been assigned a new task in Mission Control.

TASK: ${task.title}
DESCRIPTION: ${task.description || 'No description'}
PRIORITY: ${task.priority}
TASK ID: ${task.id}

Instructions:
1. Use the mc CLI to update task status: bun run cli/mc.ts task ${task.id} --status in_progress
2. Work on the task as described
3. Add a comment with your results: bun run cli/mc.ts message --task ${task.id} --content "Your results here"
4. Mark complete: bun run cli/mc.ts task ${task.id} --status done

Start working now.
    `.trim();
    
    try {
      await triggerAgent(agent.name, message);
    } catch (err) {
      console.error(`Failed to trigger ${agent.name}:`, err);
    }
  }
}

// Handle mention in message
async function handleMention(messageId: string, mentionedAgentIds: string[]) {
  const { data: message, error } = await supabase
    .from('messages')
    .select('*, tasks(title)')
    .eq('id', messageId)
    .single();
  
  if (error || !message) {
    console.error('Failed to get message:', error);
    return;
  }
  
  for (const agentId of mentionedAgentIds) {
    const agent = agents.get(agentId);
    if (!agent) continue;
    
    const taskTitle = message.tasks?.title || 'Unknown task';
    const prompt = `
You were mentioned in Mission Control.

TASK: ${taskTitle}
MESSAGE: ${message.content}

Please respond appropriately using the mc CLI:
bun run cli/mc.ts message --task ${message.task_id} --content "Your response"
    `.trim();
    
    try {
      await triggerAgent(agent.name, prompt);
    } catch (err) {
      console.error(`Failed to trigger ${agent.name} for mention:`, err);
    }
  }
}

// Heartbeat - wake all agents periodically
async function heartbeat() {
  console.log('\n💓 Heartbeat - checking for idle agents with pending tasks...');
  
  // Get tasks that are assigned but not being worked on
  const { data: pendingTasks, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('status', 'assigned')
    .order('created_at', { ascending: true });
  
  if (error) {
    console.error('Failed to get pending tasks:', error);
    return;
  }
  
  if (!pendingTasks || pendingTasks.length === 0) {
    console.log('  No pending assigned tasks');
    return;
  }
  
  console.log(`  Found ${pendingTasks.length} pending tasks`);
  
  // Group by assignee
  const tasksByAgent = new Map<string, typeof pendingTasks>();
  for (const task of pendingTasks) {
    for (const agentId of task.assignee_ids) {
      if (!tasksByAgent.has(agentId)) {
        tasksByAgent.set(agentId, []);
      }
      tasksByAgent.get(agentId)!.push(task);
    }
  }
  
  // Trigger each agent with their tasks
  for (const [agentId, tasks] of tasksByAgent) {
    const agent = agents.get(agentId);
    if (!agent) continue;
    
    const taskList = tasks.map(t => `- ${t.title} (${t.priority})`).join('\n');
    const message = `
HEARTBEAT: You have ${tasks.length} pending task(s) in Mission Control.

YOUR TASKS:
${taskList}

Pick your highest priority task and start working on it:
1. Update status to in_progress: bun run cli/mc.ts task <id> --status in_progress  
2. Do the work
3. Post your results as a comment
4. Mark as done when complete
    `.trim();
    
    try {
      await triggerAgent(agent.name, message);
    } catch (err) {
      console.error(`Heartbeat failed for ${agent.name}:`, err);
    }
  }
}

// Set up realtime subscriptions
async function setupRealtimeListeners() {
  console.log('\n📡 Setting up realtime listeners...');
  
  // Listen for task changes (assignments)
  const tasksChannel = supabase
    .channel('agent-daemon-tasks')
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'tasks' },
      async (payload) => {
        const oldTask = payload.old as { assignee_ids?: string[]; status?: string };
        const newTask = payload.new as { id: string; assignee_ids: string[]; status: string };
        
        // Check if assignees changed or task was just assigned
        const wasUnassigned = !oldTask.assignee_ids || oldTask.assignee_ids.length === 0;
        const isNowAssigned = newTask.assignee_ids && newTask.assignee_ids.length > 0;
        const statusChangedToAssigned = oldTask.status !== 'assigned' && newTask.status === 'assigned';
        
        if ((wasUnassigned && isNowAssigned) || statusChangedToAssigned) {
          console.log(`\n📋 Task assigned: ${newTask.id}`);
          await handleTaskAssigned(newTask.id, newTask.assignee_ids);
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'tasks' },
      async (payload) => {
        const task = payload.new as { id: string; assignee_ids: string[]; status: string };
        
        if (task.assignee_ids && task.assignee_ids.length > 0 && task.status === 'assigned') {
          console.log(`\n📋 New task with assignment: ${task.id}`);
          await handleTaskAssigned(task.id, task.assignee_ids);
        }
      }
    )
    .subscribe((status) => {
      console.log(`  Tasks subscription: ${status}`);
    });

  // Listen for messages with mentions
  const messagesChannel = supabase
    .channel('agent-daemon-messages')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      async (payload) => {
        const message = payload.new as { id: string; mentions: string[] };
        
        if (message.mentions && message.mentions.length > 0) {
          console.log(`\n💬 Message with mentions: ${message.id}`);
          await handleMention(message.id, message.mentions);
        }
      }
    )
    .subscribe((status) => {
      console.log(`  Messages subscription: ${status}`);
    });

  return { tasksChannel, messagesChannel };
}

// Main entry point
async function main() {
  console.log('🚀 Agent Daemon starting...');
  console.log(`   Supabase URL: ${SUPABASE_URL}`);
  console.log(`   Heartbeat interval: ${HEARTBEAT_INTERVAL_MS / 1000}s`);
  
  // Load agents
  console.log('\n📂 Loading agents...');
  await loadAgents();
  
  // Set up realtime listeners
  await setupRealtimeListeners();
  
  // Initial heartbeat
  await heartbeat();
  
  // Schedule periodic heartbeats
  setInterval(heartbeat, HEARTBEAT_INTERVAL_MS);
  
  console.log('\n✅ Agent Daemon running. Press Ctrl+C to stop.');
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n🛑 Shutting down Agent Daemon...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n\n🛑 Shutting down Agent Daemon...');
  process.exit(0);
});

// Run
main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
