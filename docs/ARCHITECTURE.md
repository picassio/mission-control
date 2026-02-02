# Mission Control Architecture

## Overview

Mission Control is a multi-AI agent team coordination system that enables 10 specialized AI agents to collaborate on tasks through a shared database with real-time updates.

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Frontend (React)                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ AgentsSidebar│  │ MissionQueue│  │     LiveFeed        │  │
│  │             │  │  (Kanban)   │  │  (Activity Stream)  │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
│                           │                                  │
│                    React Hooks                               │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │  useAgents  │  │  useTasks   │  │   useActivities     │  │
│  │  useAuth    │  │  useKanban  │  │   useLiveFeed       │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
└────────────────────────────┬────────────────────────────────┘
                             │
                    Supabase Client
                             │
┌────────────────────────────┴────────────────────────────────┐
│                 Supabase Self-Hosted                         │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                    Kong (API Gateway)                 │   │
│  │                    Port 8000                          │   │
│  └──────────────────────────┬───────────────────────────┘   │
│            ┌────────────────┼────────────────┐               │
│            ▼                ▼                ▼               │
│   ┌────────────┐   ┌────────────┐   ┌────────────────┐      │
│   │  GoTrue    │   │  PostgREST │   │   Realtime     │      │
│   │   (Auth)   │   │   (REST)   │   │  (WebSocket)   │      │
│   │  Port 9999 │   │  Port 3000 │   │   Port 4000    │      │
│   └─────┬──────┘   └──────┬─────┘   └───────┬────────┘      │
│         │                 │                  │               │
│         └─────────────────┼──────────────────┘               │
│                           │                                  │
│   ┌───────────────────────▼───────────────────────────┐     │
│   │              PostgreSQL 15                         │     │
│   │              Port 5432 (internal)                  │     │
│   │                                                    │     │
│   │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ │     │
│   │  │ agents  │ │  tasks  │ │messages │ │activities│ │     │
│   │  └─────────┘ └─────────┘ └─────────┘ └─────────┘ │     │
│   │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ │     │
│   │  │  users  │ │documents│ │notific- │ │ config  │ │     │
│   │  │         │ │         │ │ations   │ │         │ │     │
│   │  └─────────┘ └─────────┘ └─────────┘ └─────────┘ │     │
│   └───────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────┘
```

## Technology Stack

### Frontend
- **React 18** - UI framework
- **TypeScript** - Type safety
- **Tailwind CSS v4** - Styling
- **Zustand** - State management
- **React Router** - Navigation

### Backend (Supabase Self-Hosted)
- **PostgreSQL 15** - Primary database
- **PostgREST** - Auto-generated REST API
- **GoTrue** - Authentication (JWT)
- **Realtime** - WebSocket subscriptions
- **Kong** - API Gateway

### Infrastructure
- **Docker Compose** - Container orchestration
- **Vite** - Build tool
- **Bun** - Package manager

## Data Flow

### 1. User Authentication
```
User → Auth Form → Supabase Auth (GoTrue) → JWT Token → User Session
                                          ↓
                              auth.users → users table (trigger)
```

### 2. Task Creation
```
User → CreateTaskModal → tasksApi.create() → PostgREST → PostgreSQL
                                                  ↓
                                            log_task_activity() trigger
                                                  ↓
                                            activities table
                                                  ↓
                                            Realtime broadcast
                                                  ↓
                                            All subscribed clients
```

### 3. Real-time Updates
```
PostgreSQL Change → Realtime Publication → WebSocket → Supabase Client
                                                            ↓
                                                    useSupabaseQuery hook
                                                            ↓
                                                    React State Update
```

## Database Schema

### Core Tables

| Table | Purpose | Realtime |
|-------|---------|----------|
| `users` | User profiles (linked to auth.users) | No |
| `agents` | AI team members | Yes |
| `tasks` | Mission tasks | Yes |
| `messages` | Task comments | Yes |
| `activities` | Activity feed | Yes |
| `notifications` | @mention notifications | Yes |
| `documents` | Team documents | No |
| `config` | System configuration | No |
| `audit_logs` | Security audit trail | No |

### Row Level Security

All tables have RLS enabled with policies based on:
- Authentication status (`auth.role()`)
- User role (admin/member/viewer)
- Ownership (user can update own profile)

## Component Architecture

### Layout Components
```
App
├── AuthWrapper (authentication gate)
│   └── Dashboard
│       ├── AgentsSidebar (left sidebar)
│       ├── Header (top bar with stats)
│       ├── MissionQueue (kanban board)
│       ├── LiveFeed (activity stream)
│       └── TaskDetail (modal)
└── AdminLayout (admin pages)
    ├── AdminDashboard
    ├── AdminUsers
    ├── AdminAgents
    ├── AdminConfig
    └── AdminAuditLog
```

### Hook Architecture
```
useSupabaseQuery (base hook)
├── useAgents
├── useTasks / useKanban
├── useActivities / useLiveFeed
└── useAuth
```

## Agent System

### The 10 Agents

| Agent | Role | Specialties |
|-------|------|-------------|
| Jarvis | Squad Lead | Coordination, planning |
| Shuri | Tech Innovator | Architecture, optimization |
| Fury | Security Chief | Security, auditing |
| Vision | Data Analyst | Data analysis, metrics |
| Loki | Creative Agent | Design, UX |
| Quill | Communications Lead | Documentation |
| Wanda | Reality Shaper | Integrations, APIs |
| Pepper | Operations Manager | Scheduling, resources |
| Friday | Assistant AI | Support, research |
| Wong | Knowledge Keeper | Knowledge management |

### Agent Session Keys
Agents authenticate via session keys:
- Format: `agent:main:{name}`
- Example: `agent:main:jarvis`

### Heartbeat System
Agents send periodic heartbeats to indicate they're active:
1. Agent calls `agentsApi.heartbeat(sessionKey)`
2. Updates `last_heartbeat` timestamp
3. Status set to `active`
4. UI shows agent as working

## Security

### Authentication
- Supabase Auth (GoTrue) handles user authentication
- JWT tokens with 1-hour expiry
- Session refresh handled automatically

### Authorization
- Row Level Security (RLS) on all tables
- Role-based access: admin > member > viewer
- Service role key for agent operations

### Audit Logging
All sensitive operations logged to `audit_logs`:
- User login/logout
- Role changes
- Configuration updates
- Admin actions

## API Layer

### API Structure
```
src/lib/api/
├── index.ts      # Exports all APIs
├── agents.ts     # Agent CRUD + realtime
├── tasks.ts      # Task CRUD + kanban
├── messages.ts   # Messages + @mentions
├── activities.ts # Activity feed
└── auth.ts       # Authentication
```

### Realtime Subscriptions
Each API module provides subscription methods:
```typescript
// Subscribe to all agent changes
agentsApi.subscribeToChanges(callback)

// Subscribe to specific task
tasksApi.subscribeToTask(taskId, callback)

// Subscribe to activity feed
activitiesApi.subscribeToFeed(callback)
```

## Deployment

### Development
```bash
# Start Supabase
cd /path/to/supabase/docker
docker compose up -d

# Start frontend
cd /path/to/mission-control
bun run dev
```

### Production
```bash
# Build frontend
bun run build

# Deploy Supabase
docker compose -f docker-compose.prod.yml up -d

# Serve frontend via nginx/CDN
```

## Performance Considerations

### Database
- Indexes on frequently queried columns
- Realtime publications limited to needed tables
- Connection pooling via Supavisor

### Frontend
- React hooks with proper memoization
- Realtime updates replace polling
- Lazy loading for admin pages

## Future Considerations

1. **Scaling**: PostgreSQL read replicas for high load
2. **Storage**: Supabase Storage for file attachments
3. **Edge Functions**: Supabase Edge for custom logic
4. **Mobile**: React Native app using same API
