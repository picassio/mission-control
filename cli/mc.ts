#!/usr/bin/env bun
/**
 * Mission Control CLI (mc)
 * 
 * A CLI tool for AI agents to interact with Mission Control.
 * Used during heartbeats and agent work sessions.
 * 
 * Usage:
 *   mc tasks --mine                 # Tasks assigned to me
 *   mc mentions --unread            # Unread @mentions
 *   mc heartbeat                    # Report HEARTBEAT_OK
 *   mc status working               # Report HEARTBEAT_WORKING
 *   mc activity --recent            # Recent team activity
 *   mc message send --to fury "msg" # Send message to agent
 */

import { createClient } from '@supabase/supabase-js';
import type { Database } from '../src/lib/database.types';

// Configuration
const SUPABASE_URL = process.env.SUPABASE_URL || 'http://10.88.1.28:8000';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
const AGENT_ID = process.env.MC_AGENT_ID || process.env.OPENCLAW_AGENT_ID || '';
const SESSION_KEY = process.env.MC_SESSION_KEY || process.env.OPENCLAW_SESSION_KEY || '';

// Extract agent name from session key (e.g., "agent:main:jarvis" -> "jarvis")
function getAgentName(): string {
  if (AGENT_ID) return AGENT_ID;
  if (SESSION_KEY) {
    const parts = SESSION_KEY.split(':');
    if (parts.length >= 3 && parts[0] === 'agent') {
      return parts[parts.length - 1];
    }
  }
  console.error('Error: Agent identity not set. Use MC_AGENT_ID or MC_SESSION_KEY env var.');
  process.exit(1);
}

// Initialize Supabase client
function createSupabaseClient() {
  if (!SUPABASE_ANON_KEY) {
    console.error('Error: SUPABASE_ANON_KEY not set.');
    process.exit(1);
  }
  return createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// Parse command line arguments
function parseArgs() {
  const args = process.argv.slice(2);
  const command = args[0];
  const flags: Record<string, string | boolean> = {};
  const positional: string[] = [];

  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const nextArg = args[i + 1];
      if (nextArg && !nextArg.startsWith('--')) {
        flags[key] = nextArg;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(arg);
    }
  }

  return { command, flags, positional };
}

// Commands
async function tasksCommand(flags: Record<string, string | boolean>) {
  const supabase = createSupabaseClient();
  const agentName = getAgentName();

  // Get agent ID first if needed for filtering
  let myAgentId: string | null = null;
  if (flags.mine) {
    const { data: agent } = await supabase
      .from('agents')
      .select('id')
      .eq('name', agentName)
      .single();
    myAgentId = agent?.id || null;
  }

  let query = supabase
    .from('tasks')
    .select('id, title, status, priority, created_at, assignee_ids')
    .order('created_at', { ascending: false });

  if (flags.status) {
    query = query.eq('status', flags.status as string);
  }

  if (flags.priority) {
    query = query.eq('priority', flags.priority as string);
  }

  const limit = typeof flags.limit === 'string' ? parseInt(flags.limit) : 10;
  query = query.limit(limit);

  const { data: tasks, error } = await query;

  if (error) {
    console.error('Error fetching tasks:', error.message);
    process.exit(1);
  }

  // Filter for --mine if needed (array contains)
  let filteredTasks = tasks || [];
  if (flags.mine && myAgentId) {
    filteredTasks = filteredTasks.filter(t => 
      Array.isArray(t.assignee_ids) && t.assignee_ids.includes(myAgentId)
    );
  }

  if (filteredTasks.length === 0) {
    console.log('No tasks found.');
    return;
  }

  // Fetch agent names for assignees
  const allAssigneeIds = filteredTasks
    .flatMap(t => t.assignee_ids || [])
    .filter(Boolean);
  const uniqueIds = [...new Set(allAssigneeIds)];
  const agentNames: Record<string, string> = {};
  
  if (uniqueIds.length > 0) {
    const { data: agents } = await supabase
      .from('agents')
      .select('id, name')
      .in('id', uniqueIds);
    
    if (agents) {
      for (const agent of agents) {
        agentNames[agent.id] = agent.name;
      }
    }
  }

  console.log('Tasks:');
  for (const task of filteredTasks) {
    const assigneeNames = (task.assignee_ids || [])
      .map(id => agentNames[id])
      .filter(Boolean)
      .join(', ');
    console.log(`  [${task.status}] ${task.title} (${task.priority}) - ${assigneeNames || 'unassigned'}`);
  }
}

async function mentionsCommand(flags: Record<string, string | boolean>) {
  const supabase = createSupabaseClient();
  const agentName = getAgentName();

  // Check messages for @mentions
  let query = supabase
    .from('messages')
    .select('id, content, created_at, sender_id')
    .ilike('content', `%@${agentName}%`)
    .order('created_at', { ascending: false });

  const limit = typeof flags.limit === 'string' ? parseInt(flags.limit) : 10;
  query = query.limit(limit);

  const { data: messages, error } = await query;

  if (error) {
    console.error('Error fetching mentions:', error.message);
    process.exit(1);
  }

  if (!messages || messages.length === 0) {
    console.log('No mentions found.');
    return;
  }

  // Fetch sender names
  const senderIds = [...new Set(messages.map(m => m.sender_id).filter(Boolean))];
  const senderNames: Record<string, string> = {};
  
  if (senderIds.length > 0) {
    const { data: agents } = await supabase
      .from('agents')
      .select('id, name')
      .in('id', senderIds);
    
    if (agents) {
      for (const agent of agents) {
        senderNames[agent.id] = agent.name;
      }
    }
  }

  console.log('Mentions:');
  for (const msg of messages) {
    const senderName = msg.sender_id ? senderNames[msg.sender_id] : 'unknown';
    const date = new Date(msg.created_at).toLocaleString();
    console.log(`  [${date}] ${senderName}: ${msg.content.substring(0, 100)}...`);
  }
}

async function heartbeatCommand() {
  const supabase = createSupabaseClient();
  const agentName = getAgentName();

  // Update agent's last_heartbeat
  const { error } = await supabase
    .from('agents')
    .update({ 
      last_heartbeat: new Date().toISOString(),
      status: 'online'
    })
    .eq('name', agentName);

  if (error) {
    console.error('Error updating heartbeat:', error.message);
    process.exit(1);
  }

  console.log('HEARTBEAT_OK');
}

async function statusCommand(positional: string[]) {
  const supabase = createSupabaseClient();
  const agentName = getAgentName();
  const status = positional[0] || 'ok';

  const statusMap: Record<string, string> = {
    ok: 'online',
    working: 'busy',
    blocked: 'away',
    offline: 'offline'
  };

  const dbStatus = statusMap[status] || 'online';

  const { error } = await supabase
    .from('agents')
    .update({ 
      status: dbStatus,
      last_heartbeat: new Date().toISOString()
    })
    .eq('name', agentName);

  if (error) {
    console.error('Error updating status:', error.message);
    process.exit(1);
  }

  const output = status === 'working' ? 'HEARTBEAT_WORKING' :
                 status === 'blocked' ? 'HEARTBEAT_BLOCKED' :
                 'HEARTBEAT_OK';
  console.log(output);
}

async function activityCommand(flags: Record<string, string | boolean>) {
  const supabase = createSupabaseClient();

  let query = supabase
    .from('activities')
    .select('id, type, message, created_at, agent_id')
    .order('created_at', { ascending: false });

  if (flags.agent) {
    const { data: agent } = await supabase
      .from('agents')
      .select('id')
      .eq('name', flags.agent as string)
      .single();
    
    if (agent) {
      query = query.eq('agent_id', agent.id);
    }
  }

  const limit = typeof flags.limit === 'string' ? parseInt(flags.limit) : 10;
  query = query.limit(limit);

  const { data: activities, error } = await query;

  if (error) {
    console.error('Error fetching activities:', error.message);
    process.exit(1);
  }

  if (!activities || activities.length === 0) {
    console.log('No recent activity.');
    return;
  }

  // Fetch agent names
  const agentIds = [...new Set(activities.map(a => a.agent_id).filter(Boolean))];
  const agentNames: Record<string, string> = {};
  
  if (agentIds.length > 0) {
    const { data: agents } = await supabase
      .from('agents')
      .select('id, name')
      .in('id', agentIds);
    
    if (agents) {
      for (const agent of agents) {
        agentNames[agent.id] = agent.name;
      }
    }
  }

  console.log('Recent Activity:');
  for (const activity of activities) {
    const agentName = activity.agent_id ? agentNames[activity.agent_id] : 'system';
    const date = new Date(activity.created_at).toLocaleString();
    console.log(`  [${date}] ${agentName}: ${activity.type} - ${activity.message}`);
  }
}

async function messageCommand(flags: Record<string, string | boolean>, positional: string[]) {
  const supabase = createSupabaseClient();
  const agentName = getAgentName();
  const subcommand = positional[0];

  if (subcommand === 'send') {
    const to = flags.to as string;
    const content = positional.slice(1).join(' ');

    if (!to || !content) {
      console.error('Usage: mc message send --to <agent> "message"');
      process.exit(1);
    }

    // Get sender ID
    const { data: sender } = await supabase
      .from('agents')
      .select('id')
      .eq('name', agentName)
      .single();

    // Get recipient ID
    const { data: recipient } = await supabase
      .from('agents')
      .select('id')
      .eq('name', to)
      .single();

    if (!sender || !recipient) {
      console.error('Error: Agent not found.');
      process.exit(1);
    }

    const { error } = await supabase
      .from('messages')
      .insert({
        sender_id: sender.id,
        recipient_id: recipient.id,
        content,
        type: 'direct'
      });

    if (error) {
      console.error('Error sending message:', error.message);
      process.exit(1);
    }

    console.log(`Message sent to @${to}`);
  } else if (subcommand === 'list') {
    const { data: agent } = await supabase
      .from('agents')
      .select('id')
      .eq('name', agentName)
      .single();

    if (!agent) {
      console.error('Error: Agent not found.');
      process.exit(1);
    }

    const { data: messages, error } = await supabase
      .from('messages')
      .select('id, content, created_at, sender_id')
      .eq('recipient_id', agent.id)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) {
      console.error('Error fetching messages:', error.message);
      process.exit(1);
    }

    if (!messages || messages.length === 0) {
      console.log('No messages.');
      return;
    }

    // Fetch sender names
    const senderIds = [...new Set(messages.map(m => m.sender_id).filter(Boolean))];
    const senderNames: Record<string, string> = {};
    
    if (senderIds.length > 0) {
      const { data: agents } = await supabase
        .from('agents')
        .select('id, name')
        .in('id', senderIds);
      
      if (agents) {
        for (const a of agents) {
          senderNames[a.id] = a.name;
        }
      }
    }

    console.log('Messages:');
    for (const msg of messages) {
      const senderName = msg.sender_id ? senderNames[msg.sender_id] : 'unknown';
      const date = new Date(msg.created_at).toLocaleString();
      console.log(`  [${date}] ${senderName}: ${msg.content.substring(0, 100)}`);
    }
  } else {
    console.error('Usage: mc message send|list ...');
    process.exit(1);
  }
}

async function taskCommand(flags: Record<string, string | boolean>, positional: string[]) {
  const supabase = createSupabaseClient();
  const agentName = getAgentName();
  const subcommand = positional[0];

  if (subcommand === 'create') {
    const title = flags.title as string;
    const assign = flags.assign as string;

    if (!title) {
      console.error('Usage: mc task create --title "Task title" [--assign agent]');
      process.exit(1);
    }

    const assigneeIds: string[] = [];
    if (assign) {
      const { data: assignee } = await supabase
        .from('agents')
        .select('id')
        .eq('name', assign)
        .single();
      if (assignee) assigneeIds.push(assignee.id);
    }

    const { data: task, error } = await supabase
      .from('tasks')
      .insert({
        title,
        description: flags.description as string || '',
        status: 'inbox',
        priority: (flags.priority as string) || 'medium',
        assignee_ids: assigneeIds
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating task:', error.message);
      process.exit(1);
    }

    console.log(`Task created: ${task.id}`);
  } else if (subcommand === 'update') {
    const id = flags.id as string;
    const status = flags.status as string;

    if (!id) {
      console.error('Usage: mc task update --id <task_id> --status <status>');
      process.exit(1);
    }

    const updates: Record<string, unknown> = {};
    if (status) updates.status = status;
    if (flags.priority) updates.priority = flags.priority;

    const { error } = await supabase
      .from('tasks')
      .update(updates)
      .eq('id', id);

    if (error) {
      console.error('Error updating task:', error.message);
      process.exit(1);
    }

    console.log('Task updated.');
  } else if (subcommand === 'complete') {
    const id = flags.id as string;

    if (!id) {
      console.error('Usage: mc task complete --id <task_id>');
      process.exit(1);
    }

    const { error } = await supabase
      .from('tasks')
      .update({ status: 'completed' })
      .eq('id', id);

    if (error) {
      console.error('Error completing task:', error.message);
      process.exit(1);
    }

    console.log('Task completed.');
  } else {
    console.error('Usage: mc task create|update|complete ...');
    process.exit(1);
  }
}

function helpCommand() {
  console.log(`
Mission Control CLI (mc)

Commands:
  tasks                       List tasks
    --mine                    Only my assigned tasks
    --status <status>         Filter by status
    --priority <priority>     Filter by priority
    --limit <n>               Limit results (default: 10)

  mentions                    Check @mentions
    --unread                  Only unread mentions
    --limit <n>               Limit results (default: 10)

  heartbeat                   Report HEARTBEAT_OK and update status

  status <ok|working|blocked> Update agent status
    ok                        HEARTBEAT_OK - No pending work
    working                   HEARTBEAT_WORKING - Task in progress
    blocked                   HEARTBEAT_BLOCKED - Waiting on something

  activity                    View recent team activity
    --recent                  Recent activity (default)
    --agent <name>            Filter by agent
    --limit <n>               Limit results (default: 10)

  message send|list           Manage messages
    send --to <agent> "msg"   Send message to agent
    list                      List my messages

  task create|update|complete Manage tasks
    create --title "..." [--assign agent] [--priority high|medium|low]
    update --id <id> --status <status>
    complete --id <id>

Environment Variables:
  SUPABASE_URL               Mission Control API URL
  SUPABASE_ANON_KEY          Supabase anonymous key
  MC_AGENT_ID                Agent name (e.g., "jarvis")
  MC_SESSION_KEY             OpenClaw session key (e.g., "agent:main:jarvis")
`);
}

// Main
async function main() {
  const { command, flags, positional } = parseArgs();

  switch (command) {
    case 'tasks':
      await tasksCommand(flags);
      break;
    case 'mentions':
      await mentionsCommand(flags);
      break;
    case 'heartbeat':
      await heartbeatCommand();
      break;
    case 'status':
      await statusCommand(positional);
      break;
    case 'activity':
      await activityCommand(flags);
      break;
    case 'message':
      await messageCommand(flags, positional);
      break;
    case 'task':
      await taskCommand(flags, positional);
      break;
    case 'help':
    case '--help':
    case '-h':
      helpCommand();
      break;
    default:
      console.error(`Unknown command: ${command}`);
      helpCommand();
      process.exit(1);
  }
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
