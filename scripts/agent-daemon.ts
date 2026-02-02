#!/usr/bin/env bun
/**
 * Agent Daemon
 * 
 * Listens to Supabase realtime and triggers OpenClaw agents when:
 * 1. Tasks are assigned to agents (immediate)
 * 2. Agents are mentioned in messages (immediate)
 * 
 * Required env vars:
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 * 
 * Usage: bun run scripts/agent-daemon.ts
 */

import { createClient } from '@supabase/supabase-js';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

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

// Trigger specific agent with a direct message
async function triggerAgent(agentName: string, taskId: string, taskTitle: string): Promise<void> {
  const agentId = agentName.toLowerCase();
  console.log(`\n🔔 Triggering ${agentName} for task: ${taskTitle}`);
  
  try {
    const message = `You have a new task assigned. Work on it now:
1. mc task ${taskId} --status in_progress
2. Do the work described in the task
3. mc message --task ${taskId} --content "Your results here" --agent ${agentId}
4. mc task ${taskId} --status done`;

    const cmd = `source ~/.openclaw/.gateway-token && export OPENCLAW_GATEWAY_TOKEN && openclaw agent --agent ${agentId} --message "${message.replace(/"/g, '\\"').replace(/\n/g, ' ')}" --local`;
    
    // Run in background, don't wait
    exec(cmd, { 
      timeout: 120000,
      shell: '/bin/bash'
    }, (err, stdout, stderr) => {
      if (err) {
        console.error(`   ❌ Agent ${agentName} error:`, err.message);
      } else {
        console.log(`   ✅ Agent ${agentName} completed`);
      }
    });
    
    console.log(`   → Agent ${agentName} triggered (running in background)`);
  } catch (err) {
    console.error(`   ❌ Failed to trigger ${agentName}:`, (err as Error).message);
  }
}

async function handleTaskAssigned(taskId: string, assigneeIds: string[], taskTitle: string) {
  for (const agentId of assigneeIds) {
    const agent = agents.get(agentId);
    if (!agent) {
      console.warn(`   ⚠️ Unknown agent ID: ${agentId}`);
      continue;
    }
    await triggerAgent(agent.name, taskId, taskTitle);
  }
}

async function handleMention(mentionedAgentIds: string[], taskId: string, taskTitle: string, content: string) {
  for (const agentId of mentionedAgentIds) {
    const agent = agents.get(agentId);
    if (!agent) continue;
    
    console.log(`\n🔔 Triggering ${agent.name} for mention in: ${taskTitle}`);
    const agentNameLower = agent.name.toLowerCase();
    const message = `You were mentioned in task "${taskTitle}": "${content.substring(0, 100)}". Check it: mc task ${taskId}`;
    
    const cmd = `source ~/.openclaw/.gateway-token && export OPENCLAW_GATEWAY_TOKEN && openclaw agent --agent ${agentNameLower} --message "${message.replace(/"/g, '\\"')}" --local`;
    
    exec(cmd, { timeout: 120000, shell: '/bin/bash' });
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
        const task = payload.new as { id: string; title: string; assignee_ids: string[]; status: string };
        if (task.assignee_ids?.length > 0) {
          console.log(`\n📋 New task: ${task.title}`);
          await handleTaskAssigned(task.id, task.assignee_ids, task.title);
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'tasks' },
      async (payload) => {
        const oldTask = payload.old as { assignee_ids?: string[] };
        const newTask = payload.new as { id: string; title: string; assignee_ids: string[]; status: string };
        
        const oldAssignees = new Set(oldTask.assignee_ids || []);
        const newAssignees = newTask.assignee_ids || [];
        const addedAssignees = newAssignees.filter(id => !oldAssignees.has(id));
        
        if (addedAssignees.length > 0) {
          console.log(`\n📋 Task assigned: ${newTask.title}`);
          await handleTaskAssigned(newTask.id, addedAssignees, newTask.title);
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

async function main() {
  console.log('🚀 Agent Daemon starting...');
  console.log(`   Supabase: ${SUPABASE_URL}`);
  console.log(`   Mode: Direct agent trigger on task assignment`);
  
  await loadAgents();
  await setupRealtimeListeners();
  
  console.log('\n✅ Watching for task assignments...\n');
}

process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down...');
  process.exit(0);
});

main().catch(console.error);
