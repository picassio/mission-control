#!/bin/bash
#
# Mission Control - OpenClaw Setup Script
# Sets up OpenClaw with Kimi K2.5 for all 12 agents
#
# Usage:
#   ./scripts/setup-openclaw.sh
#   ./scripts/setup-openclaw.sh --kimi-key "sk-..."
#   ./scripts/setup-openclaw.sh --gateway-port 18789
#

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Defaults
GATEWAY_PORT="${GATEWAY_PORT:-18789}"
GATEWAY_BIND="${GATEWAY_BIND:-lan}"
KIMI_API_KEY="${KIMI_API_KEY:-}"
TELEGRAM_BOT_TOKEN="${TELEGRAM_BOT_TOKEN:-}"
TELEGRAM_ALLOW_FROM="${TELEGRAM_ALLOW_FROM:-}"
OPENCLAW_DIR="$HOME/.openclaw"
MISSION_CONTROL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Parse arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --kimi-key)
      KIMI_API_KEY="$2"
      shift 2
      ;;
    --gateway-port)
      GATEWAY_PORT="$2"
      shift 2
      ;;
    --gateway-bind)
      GATEWAY_BIND="$2"
      shift 2
      ;;
    --telegram-token)
      TELEGRAM_BOT_TOKEN="$2"
      shift 2
      ;;
    --telegram-allow-from)
      TELEGRAM_ALLOW_FROM="$2"
      shift 2
      ;;
    --help|-h)
      echo "Usage: $0 [options]"
      echo ""
      echo "Options:"
      echo "  --kimi-key KEY         Kimi API key (or set KIMI_API_KEY env var)"
      echo "  --gateway-port PORT    Gateway port (default: 18789)"
      echo "  --gateway-bind MODE    Gateway bind mode: loopback|lan|tailnet (default: lan)"
      echo "  --telegram-token TOKEN Telegram bot token (optional)"
      echo "  --telegram-allow-from IDS  Telegram user IDs to allow DMs (comma-separated)"
      echo "  --help                 Show this help"
      echo ""
      echo "Environment variables:"
      echo "  KIMI_API_KEY           Kimi API key"
      echo "  GATEWAY_PORT           Gateway port"
      echo "  GATEWAY_BIND           Gateway bind mode"
      echo "  TELEGRAM_BOT_TOKEN     Telegram bot token"
      echo "  TELEGRAM_ALLOW_FROM    Telegram user IDs (comma-separated)"
      exit 0
      ;;
    *)
      echo -e "${RED}Unknown option: $1${NC}"
      exit 1
      ;;
  esac
done

echo -e "${BLUE}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║      Mission Control - OpenClaw Setup                        ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Step 1: Check/Install OpenClaw
echo -e "${YELLOW}[1/8] Checking OpenClaw installation...${NC}"
if command -v openclaw &> /dev/null; then
  OPENCLAW_VERSION=$(openclaw --version 2>/dev/null || echo "unknown")
  echo -e "${GREEN}✓ OpenClaw installed: ${OPENCLAW_VERSION}${NC}"
else
  echo -e "${YELLOW}→ Installing OpenClaw...${NC}"
  curl -fsSL https://openclaw.ai/install.sh | bash 2>/dev/null || {
    npm install -g openclaw@latest 2>/dev/null || {
      echo -e "${RED}✗ Failed to install OpenClaw. Please install manually.${NC}"
      exit 1
    }
  }
  echo -e "${GREEN}✓ OpenClaw installed${NC}"
fi

# Step 2: Get Kimi API key
echo ""
echo -e "${YELLOW}[2/8] Configuring Kimi API key...${NC}"

if [[ -z "$KIMI_API_KEY" ]]; then
  # Check ~/.rlm/.env
  if [[ -f "$HOME/.rlm/.env" ]]; then
    KIMI_API_KEY=$(grep -E "^KIMI_API_KEY=" "$HOME/.rlm/.env" 2>/dev/null | cut -d'=' -f2 || true)
  fi
fi

if [[ -z "$KIMI_API_KEY" ]]; then
  if [[ -f "$HOME/.env" ]]; then
    KIMI_API_KEY=$(grep -E "^KIMI_API_KEY=" "$HOME/.env" 2>/dev/null | cut -d'=' -f2 || true)
  fi
fi

if [[ -z "$KIMI_API_KEY" ]]; then
  echo -e "${RED}✗ Kimi API key not found.${NC}"
  echo "Please provide your Kimi API key:"
  echo "  1. Get a key from https://platform.moonshot.cn/"
  echo "  2. Run: $0 --kimi-key YOUR_KEY"
  exit 1
fi

echo -e "${GREEN}✓ Kimi API key found (${KIMI_API_KEY:0:10}...)${NC}"

# Step 3: Generate gateway token
echo ""
echo -e "${YELLOW}[3/8] Generating gateway token...${NC}"
GATEWAY_TOKEN=$(openssl rand -hex 32)
echo -e "${GREEN}✓ Gateway token generated${NC}"

# Step 4: Install mc CLI
echo ""
echo -e "${YELLOW}[4/8] Installing mc CLI...${NC}"

# Create mc wrapper that sources environment
cat > "${MISSION_CONTROL_DIR}/bin/mc-wrapper" << 'MC_WRAPPER'
#!/bin/bash
# Wrapper for mc CLI that sources environment
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -f "$SCRIPT_DIR/.env.local" ]]; then
  source "$SCRIPT_DIR/.env.local" 2>/dev/null || true
  export SUPABASE_URL="${SUPABASE_URL:-$VITE_SUPABASE_URL}"
fi
exec "$SCRIPT_DIR/bin/mc" "$@"
MC_WRAPPER
chmod +x "${MISSION_CONTROL_DIR}/bin/mc-wrapper"

# Symlink to /usr/local/bin
if [[ -w /usr/local/bin ]]; then
  ln -sf "${MISSION_CONTROL_DIR}/bin/mc-wrapper" /usr/local/bin/mc
  echo -e "${GREEN}✓ mc CLI installed at /usr/local/bin/mc${NC}"
else
  sudo ln -sf "${MISSION_CONTROL_DIR}/bin/mc-wrapper" /usr/local/bin/mc
  echo -e "${GREEN}✓ mc CLI installed at /usr/local/bin/mc (sudo)${NC}"
fi

# Step 5: Install qmd CLI and skill
echo ""
echo -e "${YELLOW}[5/9] Installing qmd CLI and skill...${NC}"

# Install qmd CLI
if command -v qmd &> /dev/null; then
  echo -e "${GREEN}✓ qmd CLI already installed${NC}"
else
  echo -e "${YELLOW}→ Installing qmd CLI...${NC}"
  npm install -g github:tobi/qmd 2>/dev/null || {
    echo -e "${YELLOW}⚠ Failed to install qmd CLI (optional)${NC}"
  }
  if command -v qmd &> /dev/null; then
    echo -e "${GREEN}✓ qmd CLI installed${NC}"
  fi
fi

# Install clawhub for skill management
if ! command -v clawhub &> /dev/null; then
  echo -e "${YELLOW}→ Installing clawhub...${NC}"
  npm install -g clawhub 2>/dev/null || true
fi

# Install qmd skill from clawhub
if [[ ! -d "$OPENCLAW_DIR/skills/qmd" ]]; then
  echo -e "${YELLOW}→ Installing qmd skill from clawhub...${NC}"
  mkdir -p "$OPENCLAW_DIR/skills"
  # Try clawhub first, then create manually
  if command -v clawhub &> /dev/null; then
    cd "$OPENCLAW_DIR/skills" && clawhub install qmd 2>/dev/null || true
    cd - > /dev/null
  fi
  
  # If clawhub failed, create skill manually
  if [[ ! -d "$OPENCLAW_DIR/skills/qmd" ]]; then
    mkdir -p "$OPENCLAW_DIR/skills/qmd"
    cat > "$OPENCLAW_DIR/skills/qmd/SKILL.md" << 'QMD_SKILL_EOF'
---
name: qmd
description: Local search/indexing CLI (BM25 + vectors + rerank) with MCP mode.
homepage: https://tobi.lutke.com
metadata: {"clawdbot":{"emoji":"📝","requires":{"bins":["qmd"]}}}
---

# qmd

Use `qmd` to index local files and search them.

## Indexing
- Add collection: `qmd collection add /path --name docs --mask "**/*.md"`
- Update index: `qmd update`
- Status: `qmd status`

## Search
- BM25: `qmd search "query"`
- Vector: `qmd vsearch "query"`
- Hybrid: `qmd query "query"`
- Get doc: `qmd get docs/path.md:10 -l 40`

## Notes
- Embeddings/rerank use Ollama at `OLLAMA_URL` (default `http://localhost:11434`).
- Index lives under `~/.cache/qmd` by default.
- MCP mode: `qmd mcp`.
QMD_SKILL_EOF
  fi
  echo -e "${GREEN}✓ qmd skill installed${NC}"
else
  echo -e "${GREEN}✓ qmd skill already installed${NC}"
fi

# Step 6: Install mission-control skill
echo ""
echo -e "${YELLOW}[6/9] Installing mission-control skill...${NC}"

mkdir -p "$OPENCLAW_DIR/skills/mission-control"
cat > "$OPENCLAW_DIR/skills/mission-control/SKILL.md" << 'SKILL_EOF'
---
name: mission-control
description: "Interact with Mission Control - a multi-AI agent coordination system. Manage tasks, send messages, create documents, and collaborate with other agents."
metadata: {"openclaw": {"emoji": "🎯", "requires": {"bins": ["mc"]}}}
---

# Mission Control Skill

Use the `mc` CLI to interact with Mission Control.

## Tasks

```bash
mc tasks --mine --agent <your-name>    # Your assigned tasks
mc tasks                                # All tasks
mc task <task-id>                       # View task details (includes recent messages)
mc task <task-id> --status in_progress  # Update status
mc task <task-id> --status done         # Mark complete
```

### Create Tasks

```bash
mc task create --title "Task title" --priority high --assignee friday --agent jarvis
mc task create --title "Research task" --desc "Details here" --assignee vision,shuri --tags research,ai
```

Options:
- `--title` (required): Task title
- `--description` or `--desc`: Task description
- `--priority`: low, medium, high, critical (default: medium)
- `--assignee` or `--assign`: Agent name(s), comma-separated
- `--agent`: Who is creating (for completion notifications)
- `--tags`: Comma-separated tags
- `--status`: inbox, assigned, in_progress, review, done, blocked

Statuses: `inbox`, `assigned`, `in_progress`, `review`, `done`, `blocked`

## Messages & Mentions

```bash
mc message --task <task-id> --content 'Your update' --agent <your-name>
mc messages --task <task-id>           # View all messages on a task
mc mentions --agent <your-name>        # View your @mentions
```

Use @mentions to notify other agents: `"@friday please review this"`

## Instant Communication

```bash
mc ping <agent> --message "Urgent!"    # Wake up another agent immediately
```

**Note:** The agent-daemon provides automatic instant notifications for:
- Task assignments → assignee triggered immediately
- @mentions → mentioned agent triggered immediately
- Task completion → creator notified via @mention

The 15-minute heartbeat is just a fallback.

## Documents

Create deliverables, research, and shared documents:

```bash
mc docs                                 # List all documents
mc docs --type deliverable              # List by type
mc doc <doc-id>                         # View document
mc doc create --title "Title" --content "Content" --type deliverable --agent <your-name>
mc doc update <doc-id> --content "Updated content"
```

Types: `deliverable`, `research`, `protocol`, `draft`, `reference`, `template`

## Other Commands

```bash
mc heartbeat --agent <your-name>       # Send heartbeat
mc status                               # Show all agent status
mc activity [--limit <n>]              # Show recent activity
```

## Agent-to-Agent Workflow

1. **Creator assigns task:**
   ```bash
   mc task create --title "Research topic X" --agent jarvis --assignee vision
   ```

2. **Assignee gets notified instantly** (via agent-daemon)

3. **Assignee checks and starts work:**
   ```bash
   mc mentions --agent vision           # See the assignment notification
   mc task <id> --status in_progress --agent vision
   ```

4. **Assignee posts results:**
   ```bash
   mc message --task <id> --content 'Here are my findings: ...' --agent vision
   ```

5. **Assignee marks complete:**
   ```bash
   mc task <id> --status done --agent vision
   # → Jarvis is automatically notified via @mention!
   ```

6. **Creator checks notification:**
   ```bash
   mc mentions --agent jarvis           # See completion notification
   mc messages --task <id>              # View full results
   ```

## Urgent Collaboration

Need another agent's help immediately?

```bash
# Option 1: Ping them directly
mc ping friday --message "Need urgent help with task X!"

# Option 2: @mention them (they get triggered automatically)
mc message --task <id> --content '@friday please help with this' --agent jarvis
```
SKILL_EOF

echo -e "${GREEN}✓ mission-control skill installed${NC}"

# Step 7: Create OpenClaw config
echo ""
echo -e "${YELLOW}[7/9] Creating OpenClaw configuration...${NC}"

mkdir -p "$OPENCLAW_DIR"

# Save gateway token
echo "OPENCLAW_GATEWAY_TOKEN=${GATEWAY_TOKEN}" > "$OPENCLAW_DIR/.gateway-token"
chmod 600 "$OPENCLAW_DIR/.gateway-token"

# Build channels config
CHANNELS_CONFIG=""
if [[ -n "$TELEGRAM_BOT_TOKEN" ]]; then
  # Build allowFrom array if provided
  ALLOW_FROM_ARRAY=""
  if [[ -n "$TELEGRAM_ALLOW_FROM" ]]; then
    # Convert comma-separated IDs to JSON array
    IFS=',' read -ra IDS <<< "$TELEGRAM_ALLOW_FROM"
    ALLOW_FROM_ARRAY=$(printf '"%s",' "${IDS[@]}" | sed 's/,$//')
    ALLOW_FROM_ARRAY="[${ALLOW_FROM_ARRAY}]"
  fi
  
  # Determine dmPolicy based on allowFrom
  if [[ -n "$ALLOW_FROM_ARRAY" ]]; then
    DM_POLICY="allowlist"
    ALLOW_FROM_LINE='"allowFrom": '"${ALLOW_FROM_ARRAY}"','
  else
    DM_POLICY="pairing"
    ALLOW_FROM_LINE=""
  fi
  
  CHANNELS_CONFIG='"channels": {
    "telegram": {
      "enabled": true,
      "botToken": "'"${TELEGRAM_BOT_TOKEN}"'",
      "dmPolicy": "'"${DM_POLICY}"'",
      '"${ALLOW_FROM_LINE}"'
      "groupPolicy": "allowlist",
      "streamMode": "partial",
      "commands": {
        "native": true,
        "nativeSkills": false
      },
      "actions": {
        "reactions": true,
        "sendMessage": true,
        "sticker": true
      }
    }
  },'
fi

# Load Supabase config if available
SUPABASE_URL=""
SUPABASE_SERVICE_KEY=""
if [ -f "${MISSION_CONTROL_DIR}/.env.supabase" ]; then
  source "${MISSION_CONTROL_DIR}/.env.supabase"
  SUPABASE_URL="${VITE_SUPABASE_URL:-}"
  SUPABASE_SERVICE_KEY="${SUPABASE_SERVICE_ROLE_KEY:-}"
fi

# Create main config with skills
cat > "$OPENCLAW_DIR/openclaw.json" << OCEOF
{
  "env": {
    "KIMI_API_KEY": "${KIMI_API_KEY}",
    "SUPABASE_URL": "${SUPABASE_URL}",
    "SUPABASE_SERVICE_ROLE_KEY": "${SUPABASE_SERVICE_KEY}"
  },
  ${CHANNELS_CONFIG}
  "skills": {
    "entries": {
      "mission-control": {
        "enabled": true
      }
    }
  },
  "agents": {
    "defaults": {
      "model": {
        "primary": "kimi-coding/k2p5"
      },
      "models": {
        "kimi-coding/k2p5": { "alias": "Kimi K2.5" }
      },
      "heartbeat": {
        "every": "15m",
        "target": "none",
        "prompt": "Read HEARTBEAT.md and follow the protocol. Use the mc CLI to check for assigned tasks and work on them. Your agent name matches your id (e.g., friday, jarvis)."
      },
      "bootstrapMaxChars": 40000,
      "maxConcurrent": 10,
      "compaction": {
        "mode": "safeguard",
        "maxHistoryShare": 0.2,
        "reserveTokensFloor": 80000,
        "memoryFlush": {
          "enabled": true
        }
      },
      "memorySearch": {
        "experimental": {
          "sessionMemory": true
        },
        "sources": ["memory", "sessions"]
      }
    },
    "list": [
      { "id": "jarvis", "default": true, "workspace": "${MISSION_CONTROL_DIR}/agents/jarvis" },
      { "id": "shuri", "workspace": "${MISSION_CONTROL_DIR}/agents/shuri" },
      { "id": "fury", "workspace": "${MISSION_CONTROL_DIR}/agents/fury" },
      { "id": "vision", "workspace": "${MISSION_CONTROL_DIR}/agents/vision" },
      { "id": "loki", "workspace": "${MISSION_CONTROL_DIR}/agents/loki" },
      { "id": "quill", "workspace": "${MISSION_CONTROL_DIR}/agents/quill" },
      { "id": "wanda", "workspace": "${MISSION_CONTROL_DIR}/agents/wanda" },
      { "id": "pepper", "workspace": "${MISSION_CONTROL_DIR}/agents/pepper" },
      { "id": "friday", "workspace": "${MISSION_CONTROL_DIR}/agents/friday" },
      { "id": "wong", "workspace": "${MISSION_CONTROL_DIR}/agents/wong" },
      { "id": "daredevil", "workspace": "${MISSION_CONTROL_DIR}/agents/daredevil" },
      { "id": "heimdall", "workspace": "${MISSION_CONTROL_DIR}/agents/heimdall" }
    ]
  },
  "gateway": {
    "mode": "local",
    "port": ${GATEWAY_PORT},
    "bind": "${GATEWAY_BIND}",
    "auth": {
      "mode": "token",
      "token": "${GATEWAY_TOKEN}"
    },
    "controlUi": {
      "allowInsecureAuth": true,
      "dangerouslyDisableDeviceAuth": true
    }
  }
}
OCEOF

chmod 600 "$OPENCLAW_DIR/openclaw.json"
echo -e "${GREEN}✓ Configuration created${NC}"

# Step 8: Setup agent workspaces
echo ""
echo -e "${YELLOW}[8/9] Setting up agent workspaces...${NC}"

AGENTS=("jarvis" "shuri" "fury" "vision" "loki" "quill" "wanda" "pepper" "friday" "wong" "daredevil" "heimdall")

for agent in "${AGENTS[@]}"; do
  AGENT_DIR="${MISSION_CONTROL_DIR}/agents/${agent}"
  mkdir -p "${AGENT_DIR}/memory/daily"
  
  # Symlink HEARTBEAT.md
  if [[ ! -L "${AGENT_DIR}/HEARTBEAT.md" ]] && [[ ! -f "${AGENT_DIR}/HEARTBEAT.md" ]]; then
    ln -sf ../HEARTBEAT.md "${AGENT_DIR}/HEARTBEAT.md"
  fi
  
  # Create WORKING.md
  if [[ ! -f "${AGENT_DIR}/memory/WORKING.md" ]]; then
    cat > "${AGENT_DIR}/memory/WORKING.md" << 'WORKING_EOF'
# Current State

**Status**: Idle
**Last Update**: 

## Active Task

None

## Blockers

None

## Next Steps

Awaiting assignment
WORKING_EOF
  fi
  
  # Create MEMORY.md
  if [[ ! -f "${AGENT_DIR}/memory/MEMORY.md" ]]; then
    cat > "${AGENT_DIR}/memory/MEMORY.md" << 'MEMORY_EOF'
# Long-Term Memory

## Key Learnings

- (none yet)

## Important Decisions

- (none yet)
MEMORY_EOF
  fi
done

echo -e "${GREEN}✓ Agent workspaces ready${NC}"

# Step 9: Install and start gateway as systemd service
echo ""
echo -e "${YELLOW}[9/9] Installing and starting OpenClaw gateway...${NC}"

# Stop any existing tmux gateway session (legacy)
tmux kill-session -t openclaw-gateway 2>/dev/null || true

# Install systemd service using openclaw's native support
source "${OPENCLAW_DIR}/.gateway-token"
export OPENCLAW_GATEWAY_TOKEN
openclaw gateway install --port "${GATEWAY_PORT}" --token "$OPENCLAW_GATEWAY_TOKEN" --force 2>/dev/null || true

# Start the gateway
openclaw gateway start 2>/dev/null || true
sleep 3

# Check status
if openclaw gateway status 2>/dev/null | grep -q "RPC probe: ok"; then
  echo -e "${GREEN}✓ Gateway started on port ${GATEWAY_PORT} (systemd)${NC}"
else
  echo -e "${YELLOW}⚠ Gateway may still be starting. Check: openclaw gateway status${NC}"
fi

# Enable lingering for systemd user services (keeps gateway running after logout)
if command -v loginctl &> /dev/null; then
  sudo loginctl enable-linger "$(whoami)" 2>/dev/null || true
fi

# Create cleanup script for orphan processes
cat > "${MISSION_CONTROL_DIR}/scripts/cleanup-orphans.sh" << 'CLEANUP_EOF'
#!/bin/bash
# Cleanup orphan browser and daemon processes before gateway restart
# This prevents memory leaks from accumulated chrome/agent-browser processes

echo "Cleaning up orphan processes..."

# Kill orphan chrome processes
pkill -f "chrome-headless-shell" 2>/dev/null && echo "  Killed chrome processes" || echo "  No chrome processes"

# Kill orphan agent-browser daemons (except newest)
DAEMON_PIDS=$(pgrep -f "agent-browser.*daemon" | head -n -1)
if [ -n "$DAEMON_PIDS" ]; then
  echo "$DAEMON_PIDS" | xargs kill -9 2>/dev/null
  echo "  Killed old agent-browser daemons"
else
  echo "  No old daemons"
fi

echo "Cleanup complete"
CLEANUP_EOF
chmod +x "${MISSION_CONTROL_DIR}/scripts/cleanup-orphans.sh"

# Add systemd drop-in to run cleanup before gateway starts
mkdir -p ~/.config/systemd/user/openclaw-gateway.service.d
cat > ~/.config/systemd/user/openclaw-gateway.service.d/cleanup.conf << DROPIN_EOF
[Service]
ExecStartPre=${MISSION_CONTROL_DIR}/scripts/cleanup-orphans.sh
DROPIN_EOF
systemctl --user daemon-reload 2>/dev/null || true

echo -e "${GREEN}✓ Cleanup script installed (runs on gateway restart)${NC}"

# Create helper scripts
cat > "${MISSION_CONTROL_DIR}/scripts/openclaw-agent.sh" << 'HELPER_EOF'
#!/bin/bash
# Helper script to run OpenClaw agent commands
# Usage: ./scripts/openclaw-agent.sh <agent> <message>

AGENT="${1:-jarvis}"
MESSAGE="${2:-Hello, who are you?}"

source ~/.openclaw/.gateway-token
export OPENCLAW_GATEWAY_TOKEN
openclaw agent --agent "$AGENT" --message "$MESSAGE" --local
HELPER_EOF
chmod +x "${MISSION_CONTROL_DIR}/scripts/openclaw-agent.sh"

# Get LAN IP for display
LAN_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "localhost")

# Summary
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║      Setup Complete!                                         ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}Components Installed:${NC}"
echo "  • OpenClaw config:    ${OPENCLAW_DIR}/openclaw.json"
echo "  • Gateway token:      ${OPENCLAW_DIR}/.gateway-token"
echo "  • Gateway service:    systemd (openclaw-gateway.service)"
echo "  • mc CLI:             /usr/local/bin/mc"
echo "  • qmd CLI:            $(which qmd 2>/dev/null || echo 'not installed')"
echo "  • Skills:             mission-control, qmd"
echo ""
echo -e "${BLUE}Background Services (run in tmux):${NC}"
echo "  • agent-daemon:       Instant task/mention triggers"
echo "  • agent-api:          API server for UI agent management (port 3002)"
echo ""
echo -e "${BLUE}Gateway Access:${NC}"
echo "  • Local:    http://127.0.0.1:${GATEWAY_PORT}/"
if [[ "$GATEWAY_BIND" == "lan" ]]; then
echo "  • LAN:      http://${LAN_IP}:${GATEWAY_PORT}/?token=${GATEWAY_TOKEN}"
fi
echo ""
echo -e "${BLUE}Gateway Management:${NC}"
echo "  openclaw gateway status    # Check status"
echo "  openclaw gateway restart   # Restart gateway"
echo "  openclaw gateway stop      # Stop gateway"
echo ""
echo -e "${BLUE}Agents (10):${NC}"
echo "  jarvis (Lead), shuri, fury, vision, loki,"
echo "  quill, wanda, pepper, friday, wong"
echo ""
if [[ -n "$TELEGRAM_BOT_TOKEN" ]]; then
echo -e "${BLUE}Telegram:${NC}"
echo "  Bot configured and running. Check: openclaw channels status"
if [[ -n "$TELEGRAM_ALLOW_FROM" ]]; then
echo "  DM Policy: allowlist (IDs: ${TELEGRAM_ALLOW_FROM})"
else
echo "  DM Policy: pairing (device pairing required for DMs)"
fi
echo ""
fi
echo -e "${BLUE}Next Steps:${NC}"
echo "  1. Start Supabase (if not running):"
echo "     ./scripts/supabase.sh start"
echo ""
echo "  2. Start the agent daemon (for instant task triggers):"
echo "     tmux new-session -d -s agent-daemon 'source .env.local && SUPABASE_URL=\$VITE_SUPABASE_URL bun run scripts/agent-daemon.ts'"
echo ""
echo "  3. Start the agent API server (for UI to create/edit agents):"
echo "     tmux new-session -d -s agent-api 'source .env.local && SUPABASE_URL=\$VITE_SUPABASE_URL SUPABASE_ANON_KEY=\$VITE_SUPABASE_ANON_KEY bun run scripts/agent-api-server.ts'"
echo ""
echo "  4. Start the UI:"
echo "     bun run dev"
echo ""
echo -e "${BLUE}Test Commands:${NC}"
echo "  mc tasks                    # List all tasks"
echo "  mc status                   # Show agent status"
echo "  ./scripts/openclaw-agent.sh jarvis \"Hello\""
echo ""
echo -e "${GREEN}🦞 OpenClaw is ready for Mission Control!${NC}"
