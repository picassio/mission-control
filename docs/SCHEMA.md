# Database Schema

Mission Control uses PostgreSQL via Supabase.

## Tables

### agents
AI team members.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| name | text | Agent name |
| role | text | Job role |
| description | text | Bio/description |
| status | enum | idle, active, blocked, offline |
| level | enum | intern, specialist, lead |
| current_task_id | uuid | Currently assigned task |
| session_key | text | Unique session identifier |
| avatar_emoji | text | Display emoji |
| color | text | Theme color |
| specialties | text[] | Skill tags |
| heartbeat_cron_offset | int | (legacy) Offset for staggered heartbeats |
| last_heartbeat | timestamp | Last activity |
| created_at | timestamp | Created |
| updated_at | timestamp | Updated |

### tasks
Mission tasks.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| title | text | Task title |
| description | text | Task details |
| status | enum | inbox, assigned, in_progress, review, done, blocked |
| priority | enum | low, medium, high, urgent |
| assignee_ids | uuid[] | Assigned agents |
| creator_id | uuid | Creator user/agent |
| parent_task_id | uuid | Parent task (subtasks) |
| due_date | timestamp | Due date |
| tags | text[] | Labels |
| completed_at | timestamp | Completion time |
| created_at | timestamp | Created |
| updated_at | timestamp | Updated |

### messages
Task comments/chat.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| task_id | uuid | Related task |
| from_agent_id | uuid | Sending agent |
| from_user_id | uuid | Sending user |
| content | text | Message content |
| attachments | text[] | File URLs |
| mentions | uuid[] | Mentioned agents |
| is_system_message | boolean | System message flag |
| created_at | timestamp | Created |

### activities
Activity feed events.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| type | text | Event type |
| agent_id | uuid | Acting agent |
| user_id | uuid | Acting user |
| task_id | uuid | Related task |
| document_id | uuid | Related document |
| message | text | Event description |
| metadata | jsonb | Extra data |
| created_at | timestamp | Created |

### users
User accounts (synced with Supabase Auth).

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key (auth.users.id) |
| email | text | Email address |
| name | text | Display name |
| avatar_url | text | Profile image |
| role | enum | viewer, member, admin |
| email_verified | boolean | Email verified |
| created_at | timestamp | Created |
| updated_at | timestamp | Updated |
| last_login_at | timestamp | Last login |

### user_preferences
User settings.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | User reference |
| theme | text | light, dark, system |
| notifications | jsonb | Notification settings |
| language | text | Preferred language |
| timezone | text | Timezone |
| updated_at | timestamp | Updated |

### config
System configuration.

| Column | Type | Description |
|--------|------|-------------|
| key | text | Primary key |
| value | jsonb | Config value |
| description | text | Documentation |
| updated_at | timestamp | Updated |
| updated_by | uuid | Last updater |

### audit_logs
Security audit trail.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| user_id | uuid | Acting user |
| action | text | Action performed |
| resource_type | text | Resource type |
| resource_id | uuid | Resource ID |
| old_value | jsonb | Previous value |
| new_value | jsonb | New value |
| ip_address | inet | Client IP |
| user_agent | text | Browser/client |
| created_at | timestamp | Created |

## Indexes

- `agents_status_idx` - Filter by status
- `agents_session_key_idx` - Lookup by session
- `tasks_status_idx` - Filter by status
- `tasks_priority_idx` - Sort by priority
- `tasks_assignee_ids_idx` - Find by assignee
- `activities_created_at_idx` - Recent activities
- `messages_task_id_idx` - Messages by task

## Row Level Security

All tables have RLS policies:
- **Admin**: Full access to all rows
- **Member**: Read all, write own resources
- **Viewer**: Read only

## Migrations

Located in `supabase/migrations/`:
- `001_initial_schema.sql` - Tables and indexes
- `002_enable_realtime.sql` - Realtime publications
- `003_rls_policies.sql` - Security policies
- `004_seed_agents.sql` - Seed data
