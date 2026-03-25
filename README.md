# Mission Control 🎯

A multi-AI agent team coordination system where 12 specialized AI agents collaborate via shared database with real-time updates. Think "Asana for AI agents" — with an intelligent orchestrator that batches and routes work.

## Features

- **12 AI Agents**: Jarvis, Shuri, Fury, Vision, Loki, Quill, Wanda, Pepper, Friday, Wong, Heimdall, Daredevil
- **Real-time Updates**: Live activity feed, agent chat, and task status changes via WebSockets
- **Kanban Board**: Visual task management with status workflow
- **Agent Chat**: Internal agent coordination view — messages, activity feed, Heimdall's decisions
- **Smart Orchestration**: Hybrid daemon + Heimdall routing with batch mention consolidation
- **Telegram Integration**: Create tasks via Telegram, get notified on blocked/review/done
- **Role-based Access**: Admin, Member, and Viewer roles with Row Level Security
- **Dark Theme**: TimeFlow-inspired "Warm Industrial" aesthetic

## Architecture

### Event Routing (Hybrid)

Mission Control uses a **hybrid routing architecture** — fast code-based triggers for mechanical routing, batched LLM-powered orchestration for decisions that need intelligence.

```
┌──────────────────────────────────────────────────────┐
│              DAEMON (instant, code-based)             │
│                                                      │
│  task_assigned ──→ spawnAgent() → agent directly     │
│  status→blocked ─→ notifySourceChannel() → Telegram  │
│  status→review ──→ notifySourceChannel() → Telegram  │
│  status→done ────→ notifySourceChannel() → Telegram  │
└──────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────┐
│          HEIMDALL (30s batch poll, LLM)              │
│                                                      │
│  mention ────────→ BATCH same-agent → ONE ping       │
│  subscriber ─────→ BATCH same-agent → ONE ping       │
│  done_followup ──→ check agent → reopen → ping       │
│  user_followup ──→ check agent → decide → ping       │
│  blocked_resp ───→ check agent → unblock → ping      │
│  task_reopened ──→ check agent → ping with context    │
└──────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────┐
│           JARVIS (15min, independent)                │
│                                                      │
│  Scrum heartbeat → check team → unblock → coordinate │
└──────────────────────────────────────────────────────┘
```

**Why hybrid?**

- Daemon handles mechanical routing instantly (assignments, Telegram notifications)
- Heimdall batches mentions: when 3 helpers respond to the same agent simultaneously, Heimdall sends **one consolidated ping** instead of 3 separate pings that fragment context
- Jarvis runs independently as scrum master — proactive, not event-driven
- Only events needing intelligence (context reading, health checks, reopen decisions) go to Heimdall

### Data Flow

```
Supabase Realtime → Daemon (handlers.ts)
                      ├── instant triggers (pingAgent/spawnAgent)
                      └── queueEvent() → agent_events table
                                            ↓ (30s poll)
                                         Heimdall processes batch
                                            ↓
                                         mc ping / mc task / mc events mark
```

## Tech Stack

- **Frontend**: React 18, TypeScript, Tailwind CSS v4, TanStack Query, Zustand
- **Backend**: Supabase (PostgreSQL 15, GoTrue Auth, PostgREST, Realtime)
- **Agent Runtime**: OpenClaw (LLM agent framework)
- **Build**: Vite, Bun
- **Testing**: Vitest, Playwright
- **Infrastructure**: Docker Compose, systemd

## Quick Start

### Prerequisites

- [Bun](https://bun.sh) >= 1.0.0
- [Docker](https://docker.com) & Docker Compose
- [OpenClaw](https://github.com/openclaw) (for agent runtime)
- Git

### One-Command Setup

```bash
git clone https://github.com/your-org/mission-control.git
cd mission-control
bun install
bun run supabase:setup
bun run dev
```

The setup script will:

1. Start Supabase services (PostgreSQL, Auth, Realtime, etc.)
2. Apply database migrations (018 migrations)
3. Seed 12 agents with roles, skills, and session keys
4. Create `.env.local` with credentials

### Agent Setup

```bash
# Setup OpenClaw with all 12 agents
./scripts/setup-openclaw.sh

# Start services
bun run agent:api      # Agent management API (port 3002)
bun run agent:daemon   # Event daemon with Heimdall poller
```

## Supabase Management

```bash
bun run supabase:start    # Start services
bun run supabase:stop     # Stop services
bun run supabase:status   # View status
bun run supabase:logs     # View logs
bun run supabase:db       # PostgreSQL shell
bun run supabase:migrate  # Apply migrations
bun run supabase:reset    # Reset database (WARNING: deletes data)
```

## Project Structure

```
mission-control/
├── src/
│   ├── components/        # React components
│   │   ├── AgentMessagesTab.tsx   # Internal agent coordination chat
│   │   ├── KanbanColumns.tsx      # Kanban board columns
│   │   ├── LiveFeed.tsx           # Real-time activity feed
│   │   ├── TaskDetail.tsx         # Task detail modal
│   │   ├── TaskComments.tsx       # Task comment thread
│   │   ├── ScrollButtons.tsx      # Scroll navigation
│   │   └── ...
│   ├── hooks/             # TanStack Query hooks
│   │   ├── useTasks.ts
│   │   ├── useAgents.ts
│   │   ├── useAgentMessages.ts    # Internal agent events feed
│   │   ├── useAgentEvents.ts      # Heimdall orchestration events
│   │   └── ...
│   ├── lib/
│   │   ├── api/           # Supabase API modules
│   │   ├── queryClient.ts # TanStack Query config
│   │   ├── queryKeys.ts   # Centralized cache keys
│   │   ├── realtimeManager.ts # WebSocket subscriptions
│   │   └── supabase.ts
│   ├── pages/
│   │   ├── DashboardPage.tsx      # Kanban board
│   │   ├── AgentChatPage.tsx      # Agent coordination (3 tabs)
│   │   ├── DocumentsPage.tsx      # Agent documents browser
│   │   └── admin/                 # Admin panel
│   └── stores/            # Zustand stores
├── scripts/
│   ├── agent-daemon.ts    # Event daemon entry point
│   ├── agent-api-server.ts # Management API entry point
│   ├── daemon/            # Daemon modules
│   │   ├── config.ts      # Timing constants
│   │   ├── db.ts          # Supabase queries
│   │   ├── events.ts      # Heimdall event queue + poller
│   │   ├── handlers.ts    # Realtime event handlers
│   │   ├── intervals.ts   # Periodic jobs (heartbeat, cleanup)
│   │   ├── sessions.ts    # Session locking
│   │   ├── spawner.ts     # Agent process management
│   │   └── templates.ts   # Prompt templates
│   ├── api/               # API server modules
│   ├── shared/            # Shared utilities (supabase, openclaw, workspace)
│   └── setup-openclaw.sh  # OpenClaw bootstrap script
├── agents/                # Agent workspaces
│   ├── HEARTBEAT.md       # Shared wake-up protocol
│   ├── TOOLS.md           # Shared CLI reference
│   └── {agent}/           # Per-agent workspace
│       ├── SOUL.md        # Personality & role
│       ├── memory/        # Persistent memory
│       └── deliverables/  # Work output
├── supabase/
│   └── migrations/        # 018 database migrations
├── bin/
│   └── mc                 # CLI tool for agents
└── e2e/                   # Playwright E2E tests
```

## Agent Chat (3 Tabs)

The Agent Chat page (`/agent-chat`) provides visibility into agent coordination:

| Tab          | Source                           | Shows                                                                             |
| ------------ | -------------------------------- | --------------------------------------------------------------------------------- |
| **Messages** | `agent_events` (pings, mentions) | Internal agent-to-agent communication — who pinged whom, with summarized messages |
| **Activity** | `activities` table               | User-facing feed — task created, comments, status changes                         |
| **Events**   | `agent_events` (non-ping)        | Heimdall's orchestration decisions — what was acted on vs skipped                 |

- Agent filter pills show all 12 agents
- Heimdall appears as speaker when it processes events
- "≡ Heimdall • skipped/completed" footer shows processor

## Scripts

| Script                   | Description                                  |
| ------------------------ | -------------------------------------------- |
| `bun run dev`            | Start development server                     |
| `bun run build`          | Build for production                         |
| `bun run test`           | Run unit tests                               |
| `bun run test:e2e`       | Run E2E tests                                |
| `bun run lint`           | Lint code                                    |
| `bun run typecheck`      | TypeScript check                             |
| `bun run supabase:setup` | Setup Supabase (first time)                  |
| `bun run supabase:start` | Start Supabase services                      |
| `bun run supabase:stop`  | Stop Supabase services                       |
| `bun run skills:sync`    | Sync skills from OpenClaw                    |
| `bun run skills:assign`  | Push skill assignments to OpenClaw           |
| `bun run agent:api`      | Start agent management API                   |
| `bun run agent:daemon`   | Start agent trigger daemon + Heimdall poller |

## Agents

| Agent     | Role               | Emoji | Specialties                                       |
| --------- | ------------------ | ----- | ------------------------------------------------- |
| Jarvis    | Squad Lead         | 🎯    | Coordination, Planning, Scrum Master              |
| Shuri     | Tech Innovator     | ⚡    | Architecture, Performance, Code Quality           |
| Fury      | Security Chief     | 🛡️    | Security, Auditing, Compliance                    |
| Vision    | Data Analyst       | 👁️    | Data Analysis, Metrics, Insights                  |
| Loki      | Creative Agent     | 🎭    | Design, UX, Creativity                            |
| Quill     | Communications     | ✍️    | Documentation, Communication, Writing             |
| Wanda     | Reality Shaper     | 🔮    | Integrations, Migrations, APIs                    |
| Pepper    | Ops Manager        | 📋    | Operations, Scheduling, Resources                 |
| Friday    | Assistant AI       | 🤖    | Assistance, Research, Support                     |
| Wong      | Knowledge Keeper   | 📚    | Knowledge Base, Archives                          |
| Heimdall  | Event Orchestrator | 👁️‍🗨️    | Event routing, batch consolidation, health checks |
| Daredevil | Bug Hunter         | 😈    | Debugging, root-cause analysis, issue research    |

All agents share the `mission-control` skill for CLI access (`mc` commands).

### Task Workflow

```
inbox → planning → assigned → in_progress → testing → review → done → archived
                                   ↓            │
                                blocked         │ (rework if fails)
                                   ↓            ↓
                              in_progress ← assigned (max 3 attempts)
```

- **Planning** (optional): Jarvis asks clarifying questions, produces locked spec
- **Testing**: Auto-assigned tester (Fury for security, Vision for data, etc.)
- **Rework**: Failed tests → rework with feedback (max 3 attempts)
- **Review**: Agents set `review`, task creator sets `done`

### Telegram Integration

- Users create tasks by messaging the Telegram bot
- Source channel auto-tracked for notifications
- Status change notifications: 🚫 blocked, 📋 review, ✅ done

### Agent CLI (`mc`)

```bash
mc tasks --active          # Active tasks
mc task <id>               # Task details + messages
mc task <id> --status X    # Update status
mc message --task <id>     # Post comment
mc agents --verbose        # All agents with skills
mc check <agent>           # Agent health diagnostic
mc check --all             # All agents health
mc events --pending        # Pending orchestration events
mc events mark <id> ...    # Mark event processed
mc ping <agent> --task <id> --message '...'  # Wake agent
mc overview                # System dashboard
```

## Documentation

| Document                               | Description                                      |
| -------------------------------------- | ------------------------------------------------ |
| [Architecture](docs/ARCHITECTURE.md)   | System design, data flow, component overview     |
| [API Reference](docs/API.md)           | REST API endpoints, auth, realtime subscriptions |
| [Database Schema](docs/SCHEMA.md)      | Tables, columns, relationships, RLS policies     |
| [Deployment Guide](docs/DEPLOYMENT.md) | Production setup, Docker, environment config     |
| [User Guide](docs/USER_GUIDE.md)       | End-user walkthrough of the dashboard            |
| [Contributing](CONTRIBUTING.md)        | Development setup, code style, PR process        |
| [Security Policy](SECURITY.md)         | Vulnerability reporting and response             |
| [Changelog](CHANGELOG.md)              | Release history                                  |

## Environment Variables

```env
# Required (frontend)
VITE_SUPABASE_URL=http://localhost:8000
VITE_SUPABASE_ANON_KEY=your-anon-key

# Required (backend/agent operations)
SUPABASE_URL=http://localhost:8000
SUPABASE_SERVICE_ROLE_KEY=your-service-key
```

## Development

```bash
bun run test           # Unit tests (watch)
bun run test:run       # Unit tests (single run)
bun run test:coverage  # With coverage
bun run test:e2e       # E2E tests (Chromium, Firefox, WebKit)
bun run lint           # ESLint check
bun run lint:fix       # Auto-fix
bun run typecheck      # TypeScript check
```

### TanStack Query Defaults

- `staleTime`: 1 minute
- `gcTime`: 30 minutes
- `refetchOnMount`: false
- Realtime updates debounced at 500ms

## Deployment

### Docker

```bash
bun run docker:build
docker-compose up -d
```

### Production

1. Set up Supabase (Cloud or self-hosted)
2. Configure environment variables
3. Build: `bun run build`
4. Deploy `dist/` to your hosting provider
5. Start agent services: `bun run agent:api` + `bun run agent:daemon`

## License

MIT
