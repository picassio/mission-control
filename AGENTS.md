# Mission Control - Agent Guide

This document provides comprehensive guidance for AI coding agents working on the Mission Control project.

## Project Overview

**Mission Control** is a multi-AI agent team coordination system where 12 specialized AI agents collaborate through a shared Supabase database with real-time updates. Think "Asana for AI agents."

### The 10 Agents

| Agent | Role | Emoji | Specialties |
|-------|------|-------|-------------|
| Jarvis | Squad Lead | 🎯 | Coordination, Planning, Delegation |
| Shuri | Tech Innovator | ⚡ | Architecture, Performance, Innovation |
| Fury | Security Chief | 🛡️ | Security, Auditing, Compliance |
| Vision | Data Analyst | 👁️ | Data Analysis, Metrics, Insights |
| Loki | Creative Agent | 🎭 | Design, UX, Creativity |
| Quill | Communications Lead | ✍️ | Documentation, Communication, Writing |
| Wanda | Reality Shaper | 🔮 | Integrations, Migrations, APIs |
| Pepper | Operations Manager | 📋 | Operations, Scheduling, Resources |
| Friday | Assistant AI | 🤖 | Assistance, Research, Support |
| Wong | Knowledge Keeper | 📚 | Knowledge Base, Documentation, Archives |
| Heimdall | Event Orchestrator | 👁️‍🗨️ | Orchestration, Monitoring, Routing, Health Checks |
| Daredevil | Bug Hunter | 🔴 | Debugging, Tracing, Investigation, Root Cause |

## Technology Stack

### Frontend
- **Framework**: React 18 with TypeScript
- **Styling**: Tailwind CSS v4 with custom CSS variables
- **State Management**: Zustand (with persistence)
- **Build Tool**: Vite
- **Runtime**: Bun (>= 1.0.0)

### Backend
- **Database**: PostgreSQL 15 (via Supabase self-hosted)
- **Auth**: Supabase GoTrue
- **API**: Supabase PostgREST
- **Realtime**: Supabase Realtime (WebSockets)

### Testing
- **Unit Tests**: Vitest with jsdom
- **E2E Tests**: Playwright
- **Test Utilities**: @testing-library/react

### Development Tools
- **Linting**: ESLint with TypeScript, React, and React Hooks plugins
- **Formatting**: Prettier
- **Git Hooks**: Husky with lint-staged
- **Containerization**: Docker + Docker Compose

## Project Structure

```
mission-control/
├── src/
│   ├── components/        # React components (UI layer)
│   │   ├── AgentsSidebar.tsx
│   │   ├── MissionQueue.tsx
│   │   ├── LiveFeed.tsx
│   │   ├── TaskCard.tsx
│   │   ├── TaskDetail.tsx
│   │   └── ...
│   ├── hooks/             # Custom React hooks (data layer)
│   │   ├── useSupabaseQuery.ts   # Generic realtime query hook
│   │   ├── useTasks.ts
│   │   ├── useAgents.ts
│   │   ├── useActivities.ts
│   │   └── useAuth.ts
│   ├── lib/
│   │   ├── api/           # API modules (CRUD operations)
│   │   │   ├── tasks.ts
│   │   │   ├── agents.ts
│   │   │   ├── activities.ts
│   │   │   ├── messages.ts
│   │   │   └── auth.ts
│   │   ├── supabase.ts    # Supabase client configuration
│   │   ├── database.types.ts  # Generated TypeScript types
│   │   └── utils.ts
│   ├── pages/             # Page components
│   │   ├── DashboardPage.tsx
│   │   ├── LoginPage.tsx
│   │   ├── SettingsPage.tsx
│   │   └── admin/         # Admin pages
│   ├── stores/            # Zustand stores
│   │   ├── authStore.ts
│   │   └── themeStore.ts
│   ├── router.tsx         # React Router configuration
│   ├── main.tsx           # Application entry point
│   └── test/              # Test utilities and mocks
├── supabase/
│   └── migrations/        # Database schema migrations
│       ├── 001_initial_schema.sql
│       ├── 002_enable_realtime.sql
│       ├── 003_rls_policies.sql
│       └── 004_seed_agents.sql
├── agents/                # Agent workspaces
│   ├── AGENTS.md          # Agent operating manual
│   ├── HEARTBEAT.md       # Heartbeat protocol
│   └── {agent-name}/      # Individual agent workspaces
│       ├── SOUL.md
│       └── memory/
├── scripts/               # Setup and management scripts
│   ├── setup-supabase.sh
│   ├── supabase.sh
│   └── ...
├── tests/                 # Integration and security tests
│   ├── integration/
│   └── security/
├── e2e/                   # Playwright E2E tests
├── docker/                # Docker configuration
└── bin/                   # CLI binaries
```

## Build and Development Commands

### Prerequisites
- Bun >= 1.0.0
- Docker & Docker Compose
- Node.js >= 18.0.0 (for some tools)

### Initial Setup
```bash
# Install dependencies
bun install

# Setup Supabase (one-time)
bun run supabase:setup
```

### Development
```bash
# Start development server (port 3000 via Vite, but app serves on 5173)
bun run dev

# Type checking
bun run typecheck

# Linting
bun run lint
bun run lint:fix
```

### Testing
```bash
# Unit tests (watch mode)
bun run test

# Unit tests (single run)
bun run test:run

# Unit tests with UI
bun run test:ui

# Unit tests with coverage
bun run test:coverage

# E2E tests
bun run test:e2e

# E2E tests with UI
bun run test:e2e:ui
```

### Supabase Management
```bash
# Start Supabase services
bun run supabase:start

# Stop Supabase services
bun run supabase:stop

# Check status
bun run supabase:status

# View logs
bun run supabase:logs

# Database shell
bun run supabase:db

# Apply migrations
bun run supabase:migrate

# Reset database (WARNING: deletes all data)
bun run supabase:reset
```

### Build and Deploy
```bash
# Build for production
bun run build

# Preview production build
bun run preview

# Docker build
bun run docker:build

# Docker run
bun run docker:run
```

## Code Style Guidelines

### TypeScript
- **Strict mode enabled**: All strict TypeScript checks are on
- **No explicit `any`**: Avoid `any` types; use proper typing
- **Return types**: Not required to be explicit (inferred preferred)
- **Path alias**: Use `@/` for imports from `src/`

### ESLint Rules (Key Points)
- **File size limit**: Maximum 700 lines per file
- **Function size**: Warn at 150 lines per function
- **Complexity**: Warn at cyclomatic complexity of 15
- **Max depth**: Warn at nesting depth of 4
- **No magic numbers**: Warn on literals (except -1, 0, 1, 2, 100)
- **Console**: Only `console.warn` and `console.error` allowed
- **No var**: Use `const` or `let`
- **Strict equality**: Always use `===` and `!==`

### React Patterns
- **Functional components** with hooks
- **Custom hooks** for data fetching (`useTasks`, `useAgents`, etc.)
- **Zustand** for global state (auth, theme)
- **Real-time subscriptions** via `useSupabaseQuery` hook
- **Error boundaries** for error handling

### CSS/Styling
- **Tailwind CSS v4** with CSS variables for theming
- **CSS custom properties** for colors, spacing, typography
- **Dark theme** is default (TimeFlow-inspired "Warm Industrial" aesthetic)
- **Mobile-first** responsive design
- **Accessibility**: Focus visible styles, reduced motion support

## UI Design System

The UI follows a clean, modern dark theme inspired by TimeFlow. When creating or modifying components, follow these patterns:

### Color Palette (base scale)
```
bg-base-950  - Main background (#0a0a0a)
bg-base-900  - Card/section background (#171717)
bg-base-800  - Hover states, inputs (#262626)
bg-base-700  - Borders on hover, dividers (#404040)
text-base-100 - Primary text (white)
text-base-400 - Secondary text
text-base-500 - Muted/placeholder text
accent-500   - Primary accent (interactive elements)
```

### Semantic Colors
| Purpose | Color | Example |
|---------|-------|---------|
| Success/Online | `emerald-400/500` | Status dots, success messages |
| Warning/Standby | `amber-400/500` | Alerts, pending states |
| Error/Danger | `rose-400/500` | Delete buttons, errors |
| Info/Active | `blue-400/500` | Links, info badges |
| Purple/Agent | `purple-400/500` | Agent badges, special states |

### Component Patterns

**Cards**
```tsx
<div className="bg-base-900 rounded-xl border border-base-800 p-6">
```

**Buttons**
```tsx
// Primary
<button className="px-4 py-2 bg-accent-500 hover:bg-accent-600 text-base-950 font-medium rounded-lg">

// Secondary
<button className="px-4 py-2 bg-base-800 hover:bg-base-700 border border-base-700 text-base-300 rounded-lg">

// Danger
<button className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg">
```

**Inputs**
```tsx
<input className="w-full px-3 py-2 bg-base-800 border border-base-700 rounded-lg text-base-100 placeholder-base-500 focus:outline-none focus:ring-2 focus:ring-accent-500/50 focus:border-accent-500" />
```

**Dropdowns**
```tsx
<div className="bg-base-800 border border-base-700 rounded-xl shadow-xl p-1.5">
  <button className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-base-700/50">
    <span>{label}</span>
    {isSelected && <Check className="w-4 h-4 text-accent-500" />}
  </button>
</div>
```

**Status Indicators**
```tsx
// Dot + label
<div className="flex items-center gap-1.5">
  <span className="w-2 h-2 rounded-full bg-emerald-400" />
  <span className="text-xs text-emerald-400">Online</span>
</div>

// Badge
<span className="px-2 py-0.5 text-xs font-medium rounded bg-emerald-500/10 text-emerald-400">
  Active
</span>
```

**Section Headers**
```tsx
<div className="flex items-center gap-2 mb-4">
  <Clock className="w-5 h-5 text-accent-500" />
  <h2 className="text-lg font-semibold text-base-100">Section Title</h2>
</div>
```

**Page Headers**
```tsx
<div className="flex items-center gap-3 mb-2">
  <div className="p-2 rounded-lg bg-accent-500/10">
    <Settings className="w-6 h-6 text-accent-500" />
  </div>
  <h1 className="text-2xl sm:text-3xl font-bold text-base-100">Page Title</h1>
</div>
<p className="text-base-400">Page description text.</p>
```

### Icons (Lucide React)
- Inline: `w-4 h-4`
- Section headers: `w-5 h-5`
- Page headers: `w-6 h-6`
- With colored background: `<div className="p-2 rounded-lg bg-{color}-500/10"><Icon className="w-5 h-5 text-{color}-500" /></div>`

### Spacing Standards
- **Padding**: `p-4` (compact), `p-6` (spacious)
- **Gaps**: `gap-2` (tight), `gap-4` (normal), `gap-6` (between sections)
- **Margins**: `mb-2` (tight), `mb-4` (normal), `mb-6` (sections)

### Border Radius
- Inputs/buttons: `rounded-lg`
- Cards/dropdowns: `rounded-xl`
- Page modals: `rounded-2xl`
- Avatars/dots: `rounded-full`

### Animations
- Transitions: `transition-colors`, `transition-all`
- Loading spinners: `animate-spin`
- Pulse for active: `animate-pulse`
- Dropdown entry: `animate-in fade-in slide-in-from-top-2`

## Testing Instructions

### Unit Tests
- Co-located with source files: `*.test.{ts,tsx}`
- Use `src/test/setup.ts` for test configuration
- Supabase client is mocked in `src/test/setup.ts`
- Use `src/test/test-utils.tsx` for custom render helpers

### E2E Tests (Playwright)
- Located in `e2e/` directory
- Fixtures in `e2e/fixtures/`
- Runs against Chromium, Firefox, WebKit, and mobile viewports
- Automatically starts dev server before tests

### Writing Tests
```typescript
// Example component test
import { render, screen } from '@/test/test-utils';
import { MyComponent } from './MyComponent';

describe('MyComponent', () => {
  it('renders correctly', () => {
    render(<MyComponent />);
    expect(screen.getByText('Expected Text')).toBeInTheDocument();
  });
});
```

## Database Schema

### Core Tables
- **users**: User profiles (linked to Supabase Auth)
- **agents**: AI team members with session keys
- **tasks**: Mission tasks with kanban workflow
- **messages**: Task comments and @mentions
- **activities**: Activity feed for real-time updates
- **documents**: Team documents and deliverables
- **notifications**: Agent mention notifications
- **subscriptions**: Agent task watch list

### Task Status Workflow
```
inbox → assigned → in_progress → review → done
  ↑                                    ↓
  └──────────── blocked ←──────────────┘
```

### Row Level Security (RLS)
All tables have RLS enabled with policies based on user roles:
- **admin**: Full access to all resources
- **member**: Can create/update tasks and messages, view all
- **viewer**: Read-only access
- **service_role**: For agent operations (heartbeats, etc.)

## Security Considerations

### Authentication
- Password hashing via bcrypt (cost factor 12)
- JWT tokens with 15-minute expiry
- Refresh tokens with 7-day expiry
- Session invalidation on logout/password change

### Authorization
- Server-side permission checks via RLS
- Resource ownership verified per operation
- Service role key for agent operations only (never in frontend)

### Input Validation
- Zod schemas for runtime validation
- XSS prevention via HTML escaping
- URL validation with protocol allowlist
- Length limits enforced per field

### Environment Variables
```bash
# Required (frontend)
VITE_SUPABASE_URL=http://localhost:8000
VITE_SUPABASE_ANON_KEY=your-anon-key

# Required (backend/agent operations only)
SUPABASE_SERVICE_ROLE_KEY=your-service-key
```

**NEVER** commit `.env.local` or `.supabase-credentials` to git.

## Key Architecture Patterns

### Real-time Data Flow
1. Components use hooks like `useTasks()`, `useAgents()`
2. Hooks use `useSupabaseQuery()` for data + subscriptions
3. `useSupabaseQuery()` subscribes to Supabase Realtime
4. Database changes → WebSocket broadcast → UI updates automatically

### API Layer Pattern
```typescript
// src/lib/api/tasks.ts
export const tasksApi = {
  async list(filters?: {...}): Promise<Task[]> { ... },
  async get(id: string): Promise<Task> { ... },
  async create(task: Partial<Task>): Promise<Task> { ... },
  async update(id: string, updates: Partial<Task>): Promise<Task> { ... },
  subscribeToChanges(callback): RealtimeChannel { ... },
};
```

### Hook Pattern
```typescript
// src/hooks/useTasks.ts
export function useTasks(filters?: {...}) {
  return useSupabaseQuery({
    queryFn: () => tasksApi.list(filters),
    subscribeFn: tasksApi.subscribeToChanges,
    onRealtimeUpdate: (current, payload) => { ... },
  });
}
```

## Common Tasks

### Adding a New Component
1. Create `src/components/MyComponent.tsx`
2. Add test `src/components/MyComponent.test.tsx`
3. Export from `src/components/index.ts` if needed
4. Use in pages or other components

### Adding a New API Module
1. Create `src/lib/api/myEntity.ts`
2. Define CRUD operations and subscribe function
3. Export from `src/lib/api/index.ts`
4. Create corresponding hook in `src/hooks/useMyEntity.ts`

### Adding a Database Migration
1. Create `supabase/migrations/XXX_description.sql`
2. Apply with `bun run supabase:migrate`
3. Update `src/lib/database.types.ts` if schema changed

### Adding a New Page
1. Create `src/pages/MyPage.tsx`
2. Add route in `src/router.tsx`
3. Use lazy loading for code splitting

## Troubleshooting

### Supabase Connection Issues
- Check `.env.local` has correct credentials
- Verify Supabase is running: `bun run supabase:status`
- Check logs: `bun run supabase:logs`

### Type Errors
- Run `bun run typecheck` to see all errors
- Ensure `src/lib/database.types.ts` matches schema

### Test Failures
- Unit tests: Check mocks in `src/test/setup.ts`
- E2E tests: Ensure dev server is not already running

### Build Issues
- Clear `dist/` and `node_modules/.vite/`
- Run `bun install` to refresh dependencies

## Resources

- [CLAUDE.md](./CLAUDE.md) - Claude Code specific guidance
- [README.md](./README.md) - User-facing documentation
- [SECURITY.md](./SECURITY.md) - Security policy and procedures
- [agents/AGENTS.md](./agents/AGENTS.md) - Agent operating manual
