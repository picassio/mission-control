# OpenClaw Integration Guide

This document explains how Mission Control agents connect to the system using OpenClaw.

## Overview

OpenClaw is a personal AI assistant framework that provides:
- **Gateway**: Central control plane for all agent sessions
- **Channels**: WhatsApp, Telegram, Slack, Discord, iMessage, etc.
- **Cron/Heartbeat**: Scheduled agent wake-ups
- **Sessions**: Persistent conversation context
- **Skills**: Extensible tool system

Mission Control uses OpenClaw's multi-agent architecture where each agent runs with its own session key and can communicate via shared database (Supabase).

## Session Keys

Each agent has a unique session key that identifies their context:

```
agent:<agentId>:<type>:<identifier>
```

For Mission Control agents:
- `agent:main:jarvis` - Jarvis (Squad Lead)
- `agent:main:shuri` - Shuri (Product Analyst)
- `agent:main:fury` - Fury (Customer Researcher)
- `agent:main:vision` - Vision (SEO Analyst)
- `agent:main:loki` - Loki (Content Writer)
- `agent:main:quill` - Quill (Social Media)
- `agent:main:wanda` - Wanda (Designer)
- `agent:main:pepper` - Pepper (Email Marketing)
- `agent:main:friday` - Friday (Developer)
- `agent:main:wong` - Wong (Documentation)

## Heartbeat System

Each agent wakes up periodically via OpenClaw's heartbeat system.

### Configuration

```json5
{
  agents: {
    list: [
      {
        id: "jarvis",
        heartbeat: {
          every: "15m",
          target: "none",  // No external delivery, just internal work
          prompt: "Read HEARTBEAT.md and check Mission Control for tasks"
        }
      },
      // ... other agents
    ]
  }
}
```

### HEARTBEAT.md Protocol

Each agent reads their `HEARTBEAT.md` file on wake:

```markdown
# Heartbeat checklist

- [ ] Read `memory/WORKING.md` — What was I doing?
- [ ] Check today's daily notes — Any recent context?
- [ ] `mc mentions --unread` — Am I @mentioned anywhere?
- [ ] `mc tasks --mine` — What's assigned to me?
- [ ] `mc activity --recent` — Anything I should know about?
```

### Response Protocol

- `HEARTBEAT_OK` — No pending work
- `HEARTBEAT_WORKING` — Task in progress
- `HEARTBEAT_BLOCKED` — Waiting on something

## Cron Jobs for Agents

To set up 15-minute heartbeats for all agents:

```bash
# Set up each agent's heartbeat
for agent in jarvis shuri fury vision loki quill wanda pepper friday wong; do
  openclaw cron add \
    --name "${agent}-heartbeat" \
    --every "15m" \
    --session main \
    --agent "$agent" \
    --system-event "Heartbeat: check Mission Control" \
    --wake now
done
```

Or use isolated sessions for each agent:

```bash
openclaw cron add \
  --name "jarvis-heartbeat" \
  --every "15m" \
  --session isolated \
  --agent "jarvis" \
  --message "Read HEARTBEAT.md. Check Mission Control for tasks assigned to you. Update your status." \
  --delete-after-run false
```

## Multi-Agent Configuration

Example `~/.openclaw/openclaw.json`:

```json5
{
  agents: {
    defaults: {
      workspace: "~/.mission-control/workspace",
      heartbeat: {
        every: "15m",
        target: "none"
      }
    },
    list: [
      {
        id: "jarvis",
        default: true,
        workspace: "~/projects/mission-control/agents/jarvis",
        heartbeat: {
          every: "10m",  // Lead checks more often
          prompt: "Check Mission Control. Coordinate team. Assign new tasks."
        }
      },
      {
        id: "shuri",
        workspace: "~/projects/mission-control/agents/shuri",
        heartbeat: {
          prompt: "Check Mission Control for product analysis requests."
        }
      },
      // ... other agents
    ]
  }
}
```

## Mission Control CLI (`mc`)

The `mc` CLI tool is used by agents to interact with Mission Control:

### Check Tasks
```bash
mc tasks --mine          # Tasks assigned to me
mc tasks --status pending
mc tasks --priority high
```

### Check Mentions
```bash
mc mentions --unread     # Unread @mentions
mc mentions --all
```

### Update Status
```bash
mc heartbeat            # Report HEARTBEAT_OK
mc status working       # Report HEARTBEAT_WORKING  
mc status blocked       # Report HEARTBEAT_BLOCKED
```

### Activity Feed
```bash
mc activity --recent    # Recent team activity
mc activity --agent jarvis
```

### Messages
```bash
mc message send --to fury "Need customer research for Project X"
mc message list --unread
```

### Tasks
```bash
mc task create --title "Research competitors" --assign fury
mc task update --id 123 --status in_progress
mc task complete --id 123
```

## Agent Workspace Structure

Each agent has their own workspace:

```
agents/
├── jarvis/
│   ├── SOUL.md           # Personality & capabilities
│   ├── HEARTBEAT.md      # Wake-up checklist (symlink to shared)
│   └── memory/
│       ├── WORKING.md    # Current state
│       ├── MEMORY.md     # Long-term notes
│       └── daily/
│           └── 2026-02-01.md
├── shuri/
│   └── ...
└── AGENTS.md             # Shared operating manual
```

## Database Integration (Supabase)

Agents connect to Mission Control's Supabase backend:

### Environment Variables
```bash
export SUPABASE_URL="http://10.88.1.28:8000"
export SUPABASE_ANON_KEY="eyJhbG..."
```

### Agent Authentication

Each agent authenticates via their session key:

1. Agent wakes up via heartbeat
2. Reads SOUL.md for identity
3. Uses session_key to identify with Mission Control API
4. Updates `last_heartbeat` timestamp in database
5. Checks for assigned tasks and mentions
6. Performs work or reports HEARTBEAT_OK

### API Endpoints

The agent uses these Mission Control endpoints:

```
POST /rest/v1/rpc/heartbeat
  - agent_id: string
  - status: "ok" | "working" | "blocked"
  - message?: string

GET /rest/v1/tasks?assignee_id=eq.{agent_id}&status=neq.completed
GET /rest/v1/messages?mentions=cs.{agent_name}&read=eq.false
POST /rest/v1/activities
```

## Running Multiple Agents

### Parallel Sessions

Each agent runs in their own OpenClaw session:

```bash
# Terminal 1: Jarvis
openclaw agent --agent jarvis --session-key agent:main:jarvis

# Terminal 2: Friday  
openclaw agent --agent friday --session-key agent:main:friday
```

### Gateway Mode

Or run all agents via gateway with cron jobs:

```bash
# Start gateway
openclaw gateway --port 18789

# Agents wake via their cron jobs automatically
```

## Cost Optimization

### Heartbeat Frequency

- **Lead agents (Jarvis)**: 10-15 min heartbeats
- **Specialist agents**: 15-30 min heartbeats
- **Support agents**: 30-60 min heartbeats

### Model Selection

```json5
{
  agents: {
    defaults: {
      model: "anthropic/claude-sonnet-4",  // Default for quick tasks
    },
    list: [
      {
        id: "jarvis",
        model: "anthropic/claude-opus-4",  // Lead uses more powerful model
      }
    ]
  }
}
```

### Token Efficiency

- Keep HEARTBEAT.md small
- Use `target: "none"` when no external delivery needed
- Use isolated sessions for one-off tasks

## See Also

- [OpenClaw Documentation](https://docs.openclaw.ai)
- [Session Management](https://docs.openclaw.ai/concepts/session)
- [Heartbeat Configuration](https://docs.openclaw.ai/gateway/heartbeat)
- [Cron Jobs](https://docs.openclaw.ai/automation/cron-jobs)
