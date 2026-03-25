# Fresh Install Checklist

Use this checklist to verify a fresh Mission Control installation.

## Prerequisites

- [ ] Docker & Docker Compose installed
- [ ] Bun >= 1.0.0 installed
- [ ] KIMI_API_KEY environment variable set (for OpenClaw)

## Quick Install

```bash
git clone https://github.com/your-org/mission-control.git
cd mission-control
./scripts/setup.sh
```

## Manual Install Steps

### 1. Dependencies

```bash
bun install
```

### 2. Supabase

```bash
./scripts/setup-supabase.sh
# or
bun run supabase:setup
```

Verify:

- [ ] Supabase API running at http://localhost:8000
- [ ] Supabase Studio at http://localhost:3001
- [ ] `.env.local` created with credentials

### 2b. Database Migrations

```bash
bun run supabase:migrate
```

This applies all migrations in `supabase/migrations/`:

- 001-004: Initial schema, realtime, RLS, seed agents
- 005-006: Agent creator, agent management
- 007: Task archiving
- 008: Cascade delete fix
- 009: Documents files support
- 010: Comment activity type
- 011-012: Document & agent activity triggers

Verify:

- [ ] No errors in migration output
- [ ] `mc status` shows agents

### 3. OpenClaw

```bash
./scripts/setup-openclaw.sh
```

Verify:

- [ ] `openclaw --version` works
- [ ] Gateway running at ws://localhost:18789
- [ ] 12 agents configured in `~/.openclaw/openclaw.json`
- [ ] `mc` CLI available (`mc --help`)

### 4. Skills Sync

```bash
bun run skills:sync
```

Verify:

- [ ] Skills table populated: `mc skills`
- [ ] Should show 10+ skills

### 5. Agent Skills Assignment

```bash
bun run skills:assign
# or with dry-run first:
bun run scripts/sync-agent-skills.ts --dry-run
```

Verify:

- [ ] Agents have skills: `mc agents`
- [ ] OpenClaw config updated with per-agent tools

### 6. Start All Services

```bash
bun run services:start
# or
./scripts/start-services.sh
```

This starts all services in tmux sessions:

- `agent-api` - Agent REST API (port 3002)
- `agent-daemon` - Task trigger & status monitor
- `mc-ui` - Vite dev server (port 3000)
- `openclaw-gateway` - OpenClaw gateway (port 18789)

Verify:

- [ ] `tmux ls` shows all 4 sessions
- [ ] UI at http://localhost:3000
- [ ] Agent API: `curl http://localhost:3002/health`

To stop all services:

```bash
bun run services:stop
```

### 9. Create Admin User

```bash
./scripts/create-admin.sh
```

Verify:

- [ ] Can login with admin@mission-control.local / <your-admin-password>

## Verification Commands

```bash
# Check all services
mc status                    # Agent heartbeat status
mc agents                    # All agents with skills
mc skills                    # Available skills
mc tasks                     # Task list

# Check tmux sessions
tmux ls                      # Should show: mc-ui, agent-api, agent-daemon, openclaw-gateway

# Check Supabase
curl http://localhost:8000/rest/v1/ -H "apikey: $VITE_SUPABASE_ANON_KEY"
```

## Troubleshooting

### Skills not showing

```bash
# Re-sync from OpenClaw
bun run skills:sync
```

### Agents not showing skills

```bash
# Check DB
mc agents --verbose

# Re-assign and sync
bun run skills:assign
```

### Agent API not starting

```bash
# Check env vars
source .env.local
echo $VITE_SUPABASE_URL

# Run manually
bun run scripts/agent-api-server.ts
```

### Gateway not connecting

```bash
# Check OpenClaw status
openclaw gateway status

# Restart
systemctl --user restart openclaw-gateway
```

### Telegram BOT_COMMANDS_TOO_MUCH error

If you see this error in gateway logs:

```
[telegram] setMyCommands failed: Call to 'setMyCommands' failed! (400: Bad Request: BOT_COMMANDS_TOO_MUCH)
```

Fix by disabling `nativeSkills` in OpenClaw config:

```bash
# Edit ~/.openclaw/openclaw.json
# Change channels.telegram.commands.nativeSkills from true to false
jq '.channels.telegram.commands.nativeSkills = false' ~/.openclaw/openclaw.json > /tmp/oc.json && mv /tmp/oc.json ~/.openclaw/openclaw.json

# Restart gateway
systemctl --user restart openclaw-gateway
```

### Slow LLM responses (100+ seconds)

This is usually caused by bloated session files with too much context.

**Check session sizes:**

```bash
find ~/.openclaw/agents/*/sessions/ -name "*.jsonl" -size +500k -exec ls -lh {} \;
```

**Fix: Enable compaction** in `~/.openclaw/openclaw.json`:

```json
{
  "agents": {
    "defaults": {
      "compaction": {
        "mode": "safeguard",
        "maxHistoryShare": 0.3,
        "reserveTokensFloor": 50000
      }
    }
  }
}
```

**Or manually clean large sessions:**

```bash
find ~/.openclaw/agents/*/sessions/ -name "*.jsonl" -size +1M -delete
find ~/.openclaw/agents/*/sessions/ -name "*.lock" -delete
systemctl --user restart openclaw-gateway
```

### Gateway timing out / stuck processes

This is usually caused by orphan browser/daemon processes accumulating over time.

```bash
# Run cleanup script
./scripts/cleanup-orphans.sh

# Or manually kill orphans
pkill -f "chrome-headless-shell"
pkill -f "agent-browser.*daemon"

# Then restart gateway
systemctl --user restart openclaw-gateway
```

The cleanup script runs automatically on gateway restart (via systemd drop-in).

## Services Summary

| Service            | Port  | tmux Session     |
| ------------------ | ----- | ---------------- |
| Mission Control UI | 3000  | mc-ui            |
| Agent API          | 3002  | agent-api        |
| Supabase API       | 8000  | (docker)         |
| Supabase Studio    | 3001  | (docker)         |
| OpenClaw Gateway   | 18789 | openclaw-gateway |

## Configuration

### mc CLI Config (`~/.mc/config.yaml`)

Run `mc init` to create the config. All `mc` commands and backend scripts load from this file automatically — no env exports needed.

```yaml
supabase_url: http://localhost:8000
supabase_service_role_key: YOUR_KEY
project_dir: ~/projects/mission-control
```

### Environment Variables

Also configured in `~/.openclaw/openclaw.json` for the gateway:

| Variable                    | Purpose                  |
| --------------------------- | ------------------------ |
| `KIMI_API_KEY`              | LLM API access           |
| `SUPABASE_URL`              | Database API endpoint    |
| `SUPABASE_SERVICE_ROLE_KEY` | Database auth for agents |

## Files Created

```
~/.openclaw/
├── openclaw.json          # Agent configuration (includes env vars)
├── .gateway-token         # Gateway auth token
└── skills/
    └── mission-control/   # MC skill definition

~/.config/systemd/user/openclaw-gateway.service.d/
└── cleanup.conf           # Runs cleanup-orphans.sh on restart

/home/ubuntu/projects/mission-control/
├── .env.local             # Environment variables
├── bin/mc                 # MC CLI
└── agents/
    ├── HEARTBEAT.md       # Shared heartbeat protocol
    ├── jarvis/            # Agent workspaces
    ├── shuri/
    └── ...
```
