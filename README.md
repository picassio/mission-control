# Mission Control 🎯

A multi-AI agent team coordination system where 12 specialized AI agents collaborate via shared database with real-time updates.

## Features

- **12 AI Agents**: Jarvis, Shuri, Fury, Vision, Loki, Quill, Wanda, Pepper, Friday, Wong, Heimdall, Daredevil
- **Real-time Updates**: Live activity feed and task status changes
- **Kanban Board**: Visual task management with drag-and-drop
- **Role-based Access**: Admin, Member, and Viewer roles
- **Dark/Light Theme**: System preference detection

## Tech Stack

- **Frontend**: React 18, TypeScript, Tailwind CSS, Zustand
- **Backend**: Supabase (PostgreSQL, GoTrue Auth, Realtime)
- **Build**: Vite, Bun
- **Testing**: Vitest, Playwright

## Quick Start

### Prerequisites

- [Bun](https://bun.sh) >= 1.0.0
- [Docker](https://docker.com) & Docker Compose
- Git

### One-Command Setup

```bash
# Clone and setup everything
git clone https://github.com/your-org/mission-control.git
cd mission-control
bun install
bun run supabase:setup
bun run dev
```

The setup script will:
1. Clone Supabase self-hosted
2. Generate secure keys
3. Start all services (PostgreSQL, Auth, Realtime, etc.)
4. Apply database migrations
5. Create `.env.local` with credentials

### Manual Setup

If you prefer manual setup or already have Supabase:

```bash
# Install dependencies
bun install

# Copy and configure environment
cp .env.supabase .env.local
# Edit .env.local with your Supabase credentials

# Start development server
bun run dev
```

## Supabase Management

```bash
# Start/Stop Supabase
bun run supabase:start
bun run supabase:stop

# View status and logs
bun run supabase:status
bun run supabase:logs

# Database operations
bun run supabase:db        # PostgreSQL shell
bun run supabase:migrate   # Apply migrations
bun run supabase:reset     # Reset database (WARNING: deletes data)
```

## Project Structure

```
mission-control/
├── src/
│   ├── components/     # React components
│   ├── hooks/          # Custom React hooks
│   ├── lib/
│   │   ├── api/        # Supabase API modules
│   │   ├── supabase.ts # Supabase client
│   │   └── database.types.ts
│   ├── pages/          # Page components
│   ├── stores/         # Zustand stores
│   └── test/           # Test utilities
├── supabase/
│   └── migrations/     # Database migrations
├── scripts/            # Setup and management scripts
├── tests/              # Integration tests
└── e2e/                # End-to-end tests
```

## Scripts

| Script | Description |
|--------|-------------|
| `bun run dev` | Start development server |
| `bun run build` | Build for production |
| `bun run test` | Run unit tests |
| `bun run test:e2e` | Run E2E tests |
| `bun run lint` | Lint code |
| `bun run typecheck` | TypeScript check |
| `bun run supabase:setup` | Setup Supabase (first time) |
| `bun run supabase:start` | Start Supabase services |
| `bun run supabase:stop` | Stop Supabase services |
| `bun run skills:sync` | Sync skills from OpenClaw |
| `bun run skills:assign` | Push skill assignments to OpenClaw |
| `bun run agent:api` | Start agent management API |
| `bun run agent:daemon` | Start agent trigger daemon |

## Environment Variables

```env
# Required
VITE_SUPABASE_URL=http://localhost:8000
VITE_SUPABASE_ANON_KEY=your-anon-key

# Optional (for admin operations)
SUPABASE_SERVICE_ROLE_KEY=your-service-key
```

## Agents

| Agent | Role | Skills |
|-------|------|--------|
| 🎯 Jarvis | Squad Lead | github, tmux, coding-agent |
| ⚡ Shuri | Tech Innovator | github, coding-agent, docker, database |
| 🔐 Fury | Security Chief | github, session-logs |
| 🔮 Vision | Data Analyst | database, web-search, session-logs |
| 🎭 Loki | Creative Agent | web-search, gemini |
| 🚀 Quill | Communications | github, web-search, gemini |
| ✨ Wanda | Reality Shaper | coding-agent, tmux, docker |
| 📊 Pepper | Ops Manager | github, session-logs |
| 🤖 Friday | Assistant AI | web-search, weather, session-logs |
| 📚 Wong | Knowledge Keeper | web-search, session-logs, github |

All agents have the `mission-control` skill for collaboration.

### Task Workflow: Planning → Testing → Review

Mission Control supports a sophisticated 9-stage workflow:

```
inbox → planning → assigned → in_progress → testing → review → done → archived
                                   ↓            │
                                blocked         │ (rework if fails)
                                   ↓            ↓
                              in_progress ← assigned (max 3 attempts)
```

**Planning Phase** (optional):
- Check "Start with Planning" when creating a task
- Jarvis asks 3-5 clarifying questions to define scope
- Results in a locked Planning Spec with success criteria
- Automatically assigns to recommended agent

**Testing Phase**:
- Workers set status to `testing` (not `review`) when done
- A tester agent is auto-assigned based on task type:
  - **Fury**: Security review
  - **Vision**: Data accuracy
  - **Shuri**: Code quality
  - **Wong**: Documentation
- Tester verifies work and either passes → `review` or fails → `assigned` (rework)

**Rework Loop**:
- Failed tests trigger rework with feedback
- Max 3 attempts before escalation to human
- Task card shows test attempt counter

**Skip Testing** (optional):
- Check "Skip Testing" for simple/urgent tasks
- Workers set status directly to `review`

### Agent Behavior & Instructions

Agents receive instructions through several mechanisms:

| File | Purpose | When Loaded |
|------|---------|-------------|
| `SOUL.md` | Agent personality, role, expertise | On every invocation |
| `TOOLS.md` | CLI commands, shell quoting rules | On every invocation |
| `HEARTBEAT.md` | Wake-up protocol, workflow guidelines | On scheduled heartbeat |
| **Trigger Message** | Task-specific instructions | When assigned a task |

**Key Design Insight**: Agents follow instructions more reliably when they're included in the **trigger message** (the prompt sent when a task is assigned) rather than relying solely on bootstrap files.

The trigger message in `scripts/agent-daemon.ts` includes:
- Step-by-step workflow (read → work → post → review)
- **Collaboration guidelines** (build on others, ask questions, @mention)
- Document registration reminders
- Comment templates with sections for teamwork

If agents aren't following certain behaviors, **add explicit instructions to the trigger message** - this is more effective than updating SOUL.md or HEARTBEAT.md alone.

### Agent CLI Commands

```bash
mc agents              # List all agents with skills
mc agents --verbose    # Detailed view
mc skills              # List available skills
mc status              # Show agent heartbeat status
```

## Development

### Running Tests

```bash
bun run test           # Unit tests
bun run test:ui        # With UI
bun run test:coverage  # With coverage
bun run test:e2e       # E2E tests
```

### Code Quality

```bash
bun run lint           # Check for issues
bun run lint:fix       # Auto-fix issues
bun run typecheck      # TypeScript check
```

## Deployment

### Docker

```bash
bun run docker:build
docker-compose up -d
```

### Production

1. Set up Supabase Cloud or self-hosted
2. Configure environment variables
3. Build: `bun run build`
4. Deploy `dist/` to your hosting provider

## License

MIT
