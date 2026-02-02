# Migration Notes

## Supabase Migration (v0.4.0)

Mission Control was migrated from Convex to Supabase self-hosted for full data control.

### Key Changes

1. **Backend**: Convex → Supabase (PostgreSQL + GoTrue + Realtime)
2. **Auth**: Custom auth → Supabase Auth (GoTrue)
3. **Realtime**: Convex subscriptions → Supabase Realtime (WebSocket)
4. **Types**: Convex-generated types → Manual TypeScript types

### Type Mapping

| Old (Convex) | New (Supabase) |
|--------------|----------------|
| `_id` | `id` |
| `_creationTime` | `created_at` |
| `avatarEmoji` | `avatar_emoji` |
| `assigneeIds` | `assignee_ids` |
| `sessionKey` | `session_key` |
| `lastHeartbeat` | `last_heartbeat` |
| `fromAgentId` | `from_agent_id` |
| `taskId` | `task_id` |

### API Changes

```typescript
// Old (Convex)
import { useQuery, useMutation } from "convex/react";
import { api } from "../convex/_generated/api";

const agents = useQuery(api.agents.list);
const createTask = useMutation(api.tasks.create);

// New (Supabase)
import { useAgents, useTaskMutations } from "./hooks";

const { data: agents } = useAgents();
const { create: createTask } = useTaskMutations();
```

### Database Access

```typescript
// Old (Convex)
const result = await ctx.db.get(id);
await ctx.db.insert("tasks", data);

// New (Supabase)
const { data } = await supabase.from('tasks').select('*').eq('id', id);
await supabase.from('tasks').insert(data);
```

### Realtime Subscriptions

```typescript
// Old (Convex)
useQuery(api.activities.list); // Auto-subscribes

// New (Supabase)
supabase.channel('activities')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'activities' }, callback)
  .subscribe();
```

### Authentication

```typescript
// Old (Custom)
const { login, logout } = useAuth();

// New (Supabase Auth)
import { authApi } from './lib/api';
await authApi.signIn({ email, password });
await authApi.signOut();
```
