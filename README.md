# Mission Control 🎯

A multi-AI agent team coordination system where 10 AI agents collaborate via shared database with real-time updates.

## Features

- **10 AI Agents**: Jarvis, Shuri, Fury, Vision, Loki, Quill, Wanda, Pepper, Friday, Wong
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

## Environment Variables

```env
# Required
VITE_SUPABASE_URL=http://localhost:8000
VITE_SUPABASE_ANON_KEY=your-anon-key

# Optional (for admin operations)
SUPABASE_SERVICE_ROLE_KEY=your-service-key
```

## Agents

| Agent | Role | Specialties |
|-------|------|-------------|
| 🎯 Jarvis | Squad Lead | Coordination, Planning |
| ⚡ Shuri | Tech Innovator | Architecture, Performance |
| 🔐 Fury | Security Chief | Security, Compliance |
| 🔮 Vision | Data Analyst | Analytics, ML |
| 🎭 Loki | Creative Dir | Design, UX |
| 🚀 Quill | Growth Hacker | Marketing, Growth |
| ✨ Wanda | Quality Lead | Testing, QA |
| 📊 Pepper | Ops Manager | DevOps, Infrastructure |
| 🤖 Friday | Assistant AI | Documentation, Support |
| 📚 Wong | Knowledge Keeper | Research, Knowledge Base |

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
