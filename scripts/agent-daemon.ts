#!/usr/bin/env bun
/**
 * Agent Daemon
 * 
 * Listens to Supabase realtime and triggers OpenClaw heartbeats when:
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

// Configuration from environment
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ Missing required environment variables:');
  if (!SUPABASE_URL) console.error('   - SUPABASE_URL');
  if (!SUPABASE_SERVICE_KEY) console.error('   - SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// Agent cache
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

// Trigger OpenClaw heartbeat
async function triggerHeartbeat(reason: string): Promise<void> {
  try {
    // Escape the reason for shell
    const escapedReason = reason.replace(/"/g, '\\"').replace(/\n/g, ' ');
    const cmd = `source ~/.openclaw/.gateway-token && export OPENCLAW_GATEWAY_TOKEN && openclaw system event --text "${escapedReason}" --mode now`;
    
    const { stdout } = await execAsync(cmd, { 
      timeout: 10000,
      shell: '/bin/bash'
    });
    
    if (stdout.trim() === 'ok') {
      console.log(`   ✅ Heartbeat triggered`);
    }
  } catch (err) {
    console.error(`   ❌ Trigger failed:`, (err as Error).message);
  }
}

// Handle task assignment
async function handleTaskAssigned(taskId: string, assigneeIds: string[], taskTitle: string) {
  for (const agentId of assigneeIds) {
    const agent = agents.get(agentId);
    if (!agent) continue;
    
    console.log(`\n🔔 Triggering ${agent.name} for: ${taskTitle}`);
    const reason = `Task assigned to ${agent.name}: ${taskTitle}. Run: mc tasks --mine --agent ${agent.name.toLowerCase()}`;
    await triggerHeartbeat(reason);
  }
}

// Handle mention
async function handleMention(mentionedAgentIds: string[], taskTitle: string, content: string) {
  for (const agentId of mentionedAgentIds) {
    const agent = agents.get(agentId);
    if (!agent) continue;
    
    console.log(`\n🔔 Triggering ${agent.name} for mention in: ${taskTitle}`);
    const reason = `@mentioned in ${taskTitle}: ${content.substring(0, 80)}`;
    await triggerHeartbeat(reason);
  }
}

// Set up realtime listeners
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
          await handleMention(message.mentions, task?.title || 'task', message.content);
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
  
  await loadAgents();
  await setupRealtimeListeners();
  
  console.log('\n✅ Watching for task assignments...\n');
}

process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down...');
  process.exit(0);
});

main().catch(console.error);
