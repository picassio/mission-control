# Supabase Setup

Mission Control uses Supabase (self-hosted) for backend services.

## Services

| Service            | URL                   | Description    |
| ------------------ | --------------------- | -------------- |
| API Gateway (Kong) | http://localhost:8000 | REST API       |
| Studio             | http://localhost:3001 | Admin UI       |
| PostgreSQL         | localhost:5433        | Database       |
| GoTrue             | Internal              | Authentication |
| Realtime           | ws://localhost:8000   | WebSocket      |

## Configuration

### Environment Variables

```env
# .env.local
VITE_SUPABASE_URL=http://localhost:8000
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Starting Supabase

```bash
cd /home/ubuntu/projects/supabase-repo/docker
docker compose up -d
docker compose ps  # Verify all services healthy
```

### Applying Migrations

```bash
cd /home/ubuntu/projects/mission-control

# Apply schema
psql -h localhost -p 5433 -U postgres -d postgres \
  -f supabase/migrations/001_initial_schema.sql

# Enable realtime
psql -h localhost -p 5433 -U postgres -d postgres \
  -f supabase/migrations/002_enable_realtime.sql

# Apply RLS policies
psql -h localhost -p 5433 -U postgres -d postgres \
  -f supabase/migrations/003_rls_policies.sql

# Seed agents
psql -h localhost -p 5433 -U postgres -d postgres \
  -f supabase/migrations/004_seed_agents.sql
```

## API Access

### Client Setup

```typescript
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
);
```

### Example Queries

```typescript
// List agents
const { data: agents } = await supabase
  .from("agents")
  .select("*")
  .order("name");

// Create task
const { data: task } = await supabase
  .from("tasks")
  .insert({ title: "New Task", status: "inbox" })
  .select()
  .single();

// Subscribe to changes
supabase
  .channel("tasks")
  .on(
    "postgres_changes",
    { event: "*", schema: "public", table: "tasks" },
    (payload) => console.log(payload),
  )
  .subscribe();
```

## Authentication

### Sign Up

```typescript
const { data, error } = await supabase.auth.signUp({
  email: "user@example.com",
  password: "password123",
  options: { data: { name: "User Name" } },
});
```

### Sign In

```typescript
const { data, error } = await supabase.auth.signInWithPassword({
  email: "user@example.com",
  password: "password123",
});
```

### Get User

```typescript
const {
  data: { user },
} = await supabase.auth.getUser();
```

## Troubleshooting

### Services Not Starting

```bash
# Check logs
docker compose logs kong
docker compose logs auth

# Restart services
docker compose restart
```

### Database Connection Issues

```bash
# Test connection
psql -h localhost -p 5433 -U postgres -d postgres -c "SELECT 1"

# Check postgres logs
docker compose logs db
```

### Auth Issues

- Verify JWT keys match in `.env`
- Check GoTrue logs: `docker compose logs auth`
- Ensure `GOTRUE_SITE_URL` is set correctly
