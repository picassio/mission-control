# Mission Control API Reference

## Overview

Mission Control uses Supabase as its backend, providing:
- **REST API** - Auto-generated from PostgreSQL schema via PostgREST
- **Realtime** - WebSocket subscriptions for live updates
- **Auth** - JWT-based authentication via GoTrue

## Base URLs

| Environment | URL |
|-------------|-----|
| Development | `http://localhost:8000` |
| Production | `https://api.your-domain.com` |

## Authentication

### Headers

All authenticated requests require:

```
apikey: <your-anon-key>
Authorization: Bearer <user-jwt-token>
```

### Sign Up

```bash
curl -X POST 'http://localhost:8000/auth/v1/signup' \
  -H 'apikey: <anon-key>' \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "data": {
      "name": "John Doe"
    }
  }'
```

### Sign In

```bash
curl -X POST 'http://localhost:8000/auth/v1/token?grant_type=password' \
  -H 'apikey: <anon-key>' \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "user@example.com",
    "password": "password123"
  }'
```

Response:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600,
  "refresh_token": "..."
}
```

### Sign Out

```bash
curl -X POST 'http://localhost:8000/auth/v1/logout' \
  -H 'apikey: <anon-key>' \
  -H 'Authorization: Bearer <access-token>'
```

---

## Agents API

### List All Agents

```bash
curl 'http://localhost:8000/rest/v1/agents?select=*' \
  -H 'apikey: <anon-key>' \
  -H 'Authorization: Bearer <token>'
```

Response:
```json
[
  {
    "id": "uuid",
    "name": "Jarvis",
    "role": "Squad Lead",
    "description": "The coordinator...",
    "status": "idle",
    "level": "lead",
    "current_task_id": null,
    "session_key": "agent:main:main",
    "avatar_emoji": "🎯",
    "color": "#3B82F6",
    "specialties": ["coordination", "delegation"],
    "last_heartbeat": "2026-02-01T12:00:00Z",
    "created_at": "2026-02-01T00:00:00Z"
  }
]
```

### Get Single Agent

```bash
curl 'http://localhost:8000/rest/v1/agents?id=eq.<uuid>&select=*' \
  -H 'apikey: <anon-key>'
```

### Get Agent by Session Key

```bash
curl 'http://localhost:8000/rest/v1/agents?session_key=eq.agent:main:jarvis&select=*' \
  -H 'apikey: <anon-key>'
```

### Update Agent Status (Service Role)

```bash
curl -X PATCH 'http://localhost:8000/rest/v1/agents?id=eq.<uuid>' \
  -H 'apikey: <service-role-key>' \
  -H 'Authorization: Bearer <service-role-key>' \
  -H 'Content-Type: application/json' \
  -d '{
    "status": "active",
    "last_heartbeat": "2026-02-01T12:00:00Z"
  }'
```

---

## Tasks API

### List All Tasks

```bash
curl 'http://localhost:8000/rest/v1/tasks?select=*' \
  -H 'apikey: <anon-key>' \
  -H 'Authorization: Bearer <token>'
```

### Filter Tasks by Status

```bash
curl 'http://localhost:8000/rest/v1/tasks?status=eq.in_progress&select=*' \
  -H 'apikey: <anon-key>' \
  -H 'Authorization: Bearer <token>'
```

### Create Task

```bash
curl -X POST 'http://localhost:8000/rest/v1/tasks' \
  -H 'apikey: <anon-key>' \
  -H 'Authorization: Bearer <token>' \
  -H 'Content-Type: application/json' \
  -H 'Prefer: return=representation' \
  -d '{
    "title": "Implement feature X",
    "description": "Add the new feature as specified",
    "status": "inbox",
    "priority": "high",
    "tags": ["feature", "sprint-1"]
  }'
```

### Update Task

```bash
curl -X PATCH 'http://localhost:8000/rest/v1/tasks?id=eq.<uuid>' \
  -H 'apikey: <anon-key>' \
  -H 'Authorization: Bearer <token>' \
  -H 'Content-Type: application/json' \
  -H 'Prefer: return=representation' \
  -d '{
    "status": "in_progress",
    "assignee_ids": ["agent-uuid-1", "agent-uuid-2"]
  }'
```

### Delete Task (Admin Only)

```bash
curl -X DELETE 'http://localhost:8000/rest/v1/tasks?id=eq.<uuid>' \
  -H 'apikey: <anon-key>' \
  -H 'Authorization: Bearer <admin-token>'
```

---

## Messages API

### List Messages for Task

```bash
curl 'http://localhost:8000/rest/v1/messages?task_id=eq.<task-uuid>&select=*,from_agent:agents(id,name,avatar_emoji),from_user:users(id,name)&order=created_at.asc' \
  -H 'apikey: <anon-key>' \
  -H 'Authorization: Bearer <token>'
```

### Create Message

```bash
curl -X POST 'http://localhost:8000/rest/v1/messages' \
  -H 'apikey: <anon-key>' \
  -H 'Authorization: Bearer <token>' \
  -H 'Content-Type: application/json' \
  -H 'Prefer: return=representation' \
  -d '{
    "task_id": "<task-uuid>",
    "from_user_id": "<user-uuid>",
    "content": "Hey @Jarvis, can you look into this?",
    "mentions": ["<jarvis-agent-uuid>"]
  }'
```

---

## Activities API

### List Recent Activities

```bash
curl 'http://localhost:8000/rest/v1/activities?select=*,agent:agents(id,name,avatar_emoji),task:tasks(id,title)&order=created_at.desc&limit=50' \
  -H 'apikey: <anon-key>' \
  -H 'Authorization: Bearer <token>'
```

### Filter by Type

```bash
curl 'http://localhost:8000/rest/v1/activities?type=eq.task_created&order=created_at.desc&limit=20' \
  -H 'apikey: <anon-key>' \
  -H 'Authorization: Bearer <token>'
```

---

## Realtime Subscriptions

### JavaScript Client

```typescript
import { supabase } from './lib/supabase';

// Subscribe to all task changes
const subscription = supabase
  .channel('tasks-changes')
  .on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'tasks' },
    (payload) => {
      console.log('Task changed:', payload.new);
    }
  )
  .subscribe();

// Subscribe to specific task
const taskSubscription = supabase
  .channel('task-123')
  .on(
    'postgres_changes',
    { 
      event: '*', 
      schema: 'public', 
      table: 'tasks',
      filter: 'id=eq.123'
    },
    (payload) => console.log('Task updated:', payload)
  )
  .subscribe();

// Unsubscribe
subscription.unsubscribe();
```

### Available Channels

| Table | Events |
|-------|--------|
| tasks | INSERT, UPDATE, DELETE |
| messages | INSERT |
| activities | INSERT |
| agents | UPDATE |
| notifications | INSERT, UPDATE |

---

## TypeScript Client API

### Agents

```typescript
import { agentsApi } from './lib/api';

// List all agents
const agents = await agentsApi.list();

// Get single agent
const agent = await agentsApi.get('uuid');

// Get by session key
const agent = await agentsApi.getBySessionKey('agent:main:jarvis');

// Update status
await agentsApi.updateStatus('uuid', 'active');

// Send heartbeat (service role)
await agentsApi.heartbeat('agent:main:jarvis');

// Subscribe to changes
agentsApi.subscribeToChanges((agent) => {
  console.log('Agent updated:', agent);
});
```

### Tasks

```typescript
import { tasksApi } from './lib/api';

// List all tasks
const tasks = await tasksApi.list();

// List with filters
const tasks = await tasksApi.list({ 
  status: 'in_progress',
  priority: 'high'
});

// Get kanban board
const kanban = await tasksApi.getKanban();
// Returns: { inbox: [], assigned: [], in_progress: [], review: [], done: [], blocked: [] }

// Create task
const task = await tasksApi.create({
  title: 'New task',
  description: 'Details...',
  priority: 'medium'
});

// Update task
await tasksApi.update('uuid', { status: 'done' });

// Subscribe to changes
tasksApi.subscribeToChanges((task, event) => {
  console.log(`Task ${event}:`, task);
});
```

### Messages

```typescript
import { messagesApi } from './lib/api';

// List messages for task
const messages = await messagesApi.listByTask('task-uuid');

// Create message from user
await messagesApi.createFromUser({
  taskId: 'task-uuid',
  userId: 'user-uuid',
  content: 'Hello @Jarvis',
  mentions: ['jarvis-uuid']
});

// Create message from agent
await messagesApi.createFromAgent({
  taskId: 'task-uuid',
  agentId: 'agent-uuid',
  content: 'Working on it!'
});

// Subscribe to task messages
messagesApi.subscribeToTask('task-uuid', (message) => {
  console.log('New message:', message);
});
```

### Authentication

```typescript
import { authApi } from './lib/api';

// Sign up
const { user, error } = await authApi.signUp({
  email: 'user@example.com',
  password: 'password123',
  name: 'John Doe'
});

// Sign in
const { user, error } = await authApi.signIn({
  email: 'user@example.com',
  password: 'password123'
});

// Get current user
const user = await authApi.getUser();

// Sign out
await authApi.signOut();

// Listen for auth changes
authApi.onAuthStateChange((event, session) => {
  console.log('Auth event:', event);
});
```

---

## React Hooks

### useAgents

```typescript
import { useAgents, useAgent } from './hooks';

function MyComponent() {
  const { data: agents, loading, error } = useAgents();
  const { data: agent } = useAgent('uuid');
  
  if (loading) return <div>Loading...</div>;
  
  return (
    <div>
      {agents?.map(a => <div key={a.id}>{a.name}</div>)}
    </div>
  );
}
```

### useTasks / useKanban

```typescript
import { useTasks, useKanban, useTaskMutations } from './hooks';

function TaskBoard() {
  const { data: kanban, loading } = useKanban();
  const { create, updateStatus } = useTaskMutations();
  
  const handleCreate = async () => {
    await create({ title: 'New task', priority: 'medium' });
  };
  
  return (
    <div>
      {Object.entries(kanban || {}).map(([status, tasks]) => (
        <div key={status}>
          <h2>{status}</h2>
          {tasks.map(task => <TaskCard key={task.id} task={task} />)}
        </div>
      ))}
    </div>
  );
}
```

### useAuth

```typescript
import { useAuth } from './hooks';

function LoginPage() {
  const { user, loading, signIn, signOut } = useAuth();
  
  if (loading) return <div>Loading...</div>;
  
  if (user) {
    return (
      <div>
        Welcome, {user.name}!
        <button onClick={signOut}>Sign Out</button>
      </div>
    );
  }
  
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      signIn(email, password);
    }}>
      {/* form fields */}
    </form>
  );
}
```

---

## Error Handling

### REST API Errors

```json
{
  "code": "PGRST301",
  "details": null,
  "hint": null,
  "message": "JWT expired"
}
```

### Common Error Codes

| Code | Description |
|------|-------------|
| PGRST301 | JWT expired |
| PGRST302 | Invalid JWT |
| 42501 | RLS policy violation |
| 23505 | Unique constraint violation |

### Handling in TypeScript

```typescript
try {
  const task = await tasksApi.create({ title: 'Test' });
} catch (error) {
  if (error.code === '42501') {
    console.log('Permission denied');
  } else {
    console.log('Error:', error.message);
  }
}
```

---

## Rate Limiting

Default limits:
- 100 requests per minute per IP
- 1000 requests per minute per user

Headers returned:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1706817600
```
