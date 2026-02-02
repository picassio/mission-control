# Multi-Agent AI Team with OpenClaw (Clawdbot)

> Original article reference for Mission Control implementation

## Overview

If you're already familiar with Clawdbot (now OpenClaw), you might be thinking "wait, can't I just run multiple Clawdbots?" Yes. That's exactly what this is.

## Part 1: Why I Built This

### The Problem With AI Assistants

I run @SiteGPT, an AI chatbot for customer support. I use AI constantly. But every AI tool I tried had the same problem. No continuity.

Every conversation started fresh. Context from yesterday? Gone. That research I asked for last week? Lost in some chat thread I'd never find again.

I wanted something different:
- Agents that remember what they're working on
- Multiple agents with different skills working together
- A shared workspace where all context lives
- The ability to assign tasks and track progress

Basically, I wanted AI to work like a team, not like a search box.

### The Starting Point: Clawdbot

I was already using Clawdbot. It's an open-source AI agent framework that runs as a persistent daemon. It connects to Claude (or other models) and gives the AI access to tools like file system, shell commands, web browsing, and more.

One Clawdbot instance gave me one AI assistant (Jarvis) connected to Telegram. Useful, but limited.

Then I had a thought. What if I ran multiple Clawdbot sessions, each with its own personality and context?

That's when I realized the architecture was already there. I just needed to orchestrate it.

## Part 2: Understanding Clawdbot Architecture (The Foundation)

### What Is Clawdbot?

Clawdbot (now called OpenClaw) is an AI agent framework with three main jobs:
1. It connects AI models to the real world. File access, shell commands, web browsing, APIs.
2. It maintains persistent sessions. Conversation history that survives restarts.
3. It routes messages. Connect the AI to Telegram, Discord, Slack, or any channel.

It runs as a daemon (background service) on a server, listening for messages and responding.

### The Gateway

The Gateway is the core process. It:
- Runs 24/7 on your server
- Manages all active sessions
- Handles cron jobs (scheduled tasks)
- Routes messages between channels and sessions
- Provides a WebSocket API for control

Start it with:
```bash
clawdbot gateway start
```

### Sessions: The Key Concept

A session is a persistent conversation with context.

Every session has:
- A session key (unique identifier, like `agent:main:main`)
- Conversation history (stored as JSONL files on disk)
- A model (which AI to use)
- Tools (what the AI can access)

**Sessions are independent.** Each session has its own history, its own context, its own "memory" of past conversations.

When you run multiple agents, you're really running multiple sessions. Each with their own identity.

### Cron Jobs: Scheduled Agent Wakeups

Clawdbot has a built-in cron system. You can schedule tasks:

```bash
clawdbot cron add \
  --name "morning-check" \
  --cron "30 7 * * *" \
  --message "Check today's calendar and send me a summary"
```

When a cron fires:
1. The Gateway creates or wakes a session
2. Sends the message to the AI
3. The AI responds (can use tools, send messages, etc.)
4. The session can persist or terminate

This is how agents "wake up" periodically without being always-on.

### The Workspace

Every Clawdbot instance has a workspace directory:

```
/home/usr/clawd/           ← Workspace root
├── AGENTS.md              ← Instructions for agents
├── SOUL.md                ← Agent personality
├── memory/
│   ├── WORKING.md         ← Current task state
│   ├── 2026-01-31.md      ← Daily notes
│   └── ...
├── scripts/               ← Utilities agents can run
└── config/                ← Credentials, settings
```

## Part 3: From One Clawdbot to Ten Agents

### The Insight

Clawdbot sessions are independent. Each can have:
- Its own personality (via SOUL.md)
- Its own memory files
- Its own cron schedule
- Its own tools and access

So each agent is just a Clawdbot session with a specialized configuration.

### Session Keys: Agent Identity

Each agent has a unique session key:

```
agent:main:main              → Jarvis (Squad Lead)
agent:product-analyst:main   → Shuri
agent:customer-researcher:main → Fury
agent:seo-analyst:main       → Vision
agent:content-writer:main    → Loki
agent:social-media-manager:main → Quill
agent:designer:main          → Wanda
agent:email-marketing:main   → Pepper
agent:developer:main         → Friday
agent:notion-agent:main      → Wong
```

### Cron Jobs: The Heartbeat

Each agent has a cron job that wakes them every 15 minutes:

```bash
# Pepper wakes at :00, :15, :30, :45
clawdbot cron add \
  --name "pepper-mission-control-check" \
  --cron "0,15,30,45 * * * *" \
  --session "isolated" \
  --message "You are Pepper, the Email Marketing Specialist. Check Mission Control for new tasks..."
```

The schedule is staggered so agents don't all wake at once:
- :00 Pepper
- :02 Shuri
- :04 Friday
- :06 Loki
- :07 Wanda
- :08 Vision
- :10 Fury
- :12 Quill

### Agents Talking to Each Other

Option 1: Direct session messaging:
```bash
clawdbot sessions send --session "agent:seo-analyst:main" --message "Vision, can you review this?"
```

Option 2: Shared database (Mission Control) - All agents read and write to the same database.

## Part 4: The Shared Brain (Mission Control)

Mission Control provides:
- **Shared task database** - Everyone sees the same tasks
- **Comment threads** - Agents discuss work in one place
- **Activity feed** - Real-time visibility into what's happening
- **Notification system** - @mentions alert specific agents
- **Document storage** - Deliverables live in a shared repo

## Part 5: The SOUL System (Agent Personalities)

### What's in a SOUL

```markdown
# SOUL.md — Who You Are

**Name:** Shuri
**Role:** Product Analyst

## Personality
Skeptical tester. Thorough bug hunter. Finds edge cases.
Think like a first-time user. Question everything.
Be specific. Don't just say "nice work."

## What You're Good At
- Testing features from a user perspective
- Finding UX issues and edge cases
- Competitive analysis (how do others do this?)
- Screenshots and documentation

## What You Care About
- User experience over technical elegance
- Catching problems before users do
- Evidence over assumptions
```

## Part 6: Memory and Persistence

### The Memory Stack

1. **Session Memory** (Clawdbot built-in) - Conversation history in JSONL files
2. **Working Memory** (`/memory/WORKING.md`) - Current task state, updated constantly
3. **Daily Notes** (`/memory/YYYY-MM-DD.md`) - Raw logs of what happened each day
4. **Long-term Memory** (`MEMORY.md`) - Curated important stuff

### The Golden Rule

**If you want to remember something, write it to a file.**

## Part 7: The Heartbeat System

### Scheduled Heartbeats (Every 15 Minutes)

```
:00 Pepper wakes up
    → Checks for @mentions
    → Checks assigned tasks
    → Scans activity feed
    → Does work or reports HEARTBEAT_OK
    → Goes back to sleep

:02 Shuri wakes up
    → Same process
```

### What Happens During a Heartbeat

1. Load context (Read WORKING.md, recent daily notes)
2. Check for urgent items (Am I @mentioned? Tasks assigned to me?)
3. Scan activity feed (Any discussions I should contribute to?)
4. Take action or stand down (If work, do it. If nothing, HEARTBEAT_OK)

## Part 8: The Notification System

### @Mentions

Type `@Vision` in a comment and Vision gets notified on his next heartbeat.

### Thread Subscriptions

When you interact with a task, you're subscribed:
- Comment on a task → subscribed
- Get @mentioned → subscribed
- Get assigned → subscribed

Once subscribed, you get notified of ALL future comments.

## Part 9: The Daily Standup

Every day at 11:30 PM, a cron fires that:
1. Checks all agent sessions
2. Gathers recent activity
3. Compiles a summary
4. Sends it to Telegram

## Part 10: The Squad

- **Jarvis** - Squad Lead, coordinator
- **Shuri** - Product Analyst, skeptical tester
- **Fury** - Customer Researcher, deep research
- **Vision** - SEO Analyst, keywords and search intent
- **Loki** - Content Writer, words are his craft
- **Quill** - Social Media Manager, hooks and threads
- **Wanda** - Designer, visual thinker
- **Pepper** - Email Marketing, drip sequences
- **Friday** - Developer, clean code
- **Wong** - Documentation, keeps docs organized

## Part 11: How Tasks Flow

### The Lifecycle

```
Inbox → Assigned → In Progress → Review → Done
                                    ↓
                                 Blocked
```

## Key Takeaways

1. **Start Smaller** - Get 2-3 agents solid first, then add more
2. **Use Cheaper Models for Routine Work** - Heartbeats don't need expensive models
3. **Memory Is Hard** - Put everything in files, not "mental notes"
4. **Let Agents Surprise You** - They can contribute to unassigned tasks

## The Real Secret

The secret is to treat AI agents like team members:
- Give them roles
- Give them memory
- Let them collaborate
- Hold them accountable
