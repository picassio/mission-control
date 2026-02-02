#!/bin/bash
#
# Mission Control - OpenClaw Setup Script
# Sets up OpenClaw with Kimi K2.5 for all 10 agents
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
NC='\033[0m' # No Color

# Defaults
GATEWAY_PORT="${GATEWAY_PORT:-18789}"
KIMI_API_KEY="${KIMI_API_KEY:-}"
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
    --help|-h)
      echo "Usage: $0 [options]"
      echo ""
      echo "Options:"
      echo "  --kimi-key KEY      Kimi API key (or set KIMI_API_KEY env var)"
      echo "  --gateway-port PORT Gateway port (default: 18789)"
      echo "  --help              Show this help"
      echo ""
      echo "Environment variables:"
      echo "  KIMI_API_KEY        Kimi API key"
      echo "  GATEWAY_PORT        Gateway port"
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
echo -e "${YELLOW}[1/6] Checking OpenClaw installation...${NC}"
if command -v openclaw &> /dev/null; then
  OPENCLAW_VERSION=$(openclaw --version 2>/dev/null || echo "unknown")
  echo -e "${GREEN}✓ OpenClaw installed: ${OPENCLAW_VERSION}${NC}"
else
  echo -e "${YELLOW}→ Installing OpenClaw...${NC}"
  curl -fsSL https://openclaw.ai/install.sh | bash 2>/dev/null || {
    # If interactive install fails, try npm
    npm install -g openclaw@latest 2>/dev/null || {
      echo -e "${RED}✗ Failed to install OpenClaw. Please install manually:${NC}"
      echo "  curl -fsSL https://openclaw.ai/install.sh | bash"
      exit 1
    }
  }
  echo -e "${GREEN}✓ OpenClaw installed${NC}"
fi

# Step 2: Get Kimi API key
echo ""
echo -e "${YELLOW}[2/6] Configuring Kimi API key...${NC}"

# Try to find key from various sources
if [[ -z "$KIMI_API_KEY" ]]; then
  # Check ~/.rlm/.env
  if [[ -f "$HOME/.rlm/.env" ]]; then
    KIMI_API_KEY=$(grep -E "^KIMI_API_KEY=" "$HOME/.rlm/.env" 2>/dev/null | cut -d'=' -f2 || true)
  fi
fi

if [[ -z "$KIMI_API_KEY" ]]; then
  # Check ~/.env
  if [[ -f "$HOME/.env" ]]; then
    KIMI_API_KEY=$(grep -E "^KIMI_API_KEY=" "$HOME/.env" 2>/dev/null | cut -d'=' -f2 || true)
  fi
fi

if [[ -z "$KIMI_API_KEY" ]]; then
  echo -e "${RED}✗ Kimi API key not found.${NC}"
  echo ""
  echo "Please provide your Kimi API key:"
  echo "  1. Get a key from https://platform.moonshot.cn/"
  echo "  2. Run: $0 --kimi-key YOUR_KEY"
  echo "  3. Or set: export KIMI_API_KEY=YOUR_KEY"
  exit 1
fi

echo -e "${GREEN}✓ Kimi API key found (${KIMI_API_KEY:0:10}...)${NC}"

# Step 3: Generate gateway token
echo ""
echo -e "${YELLOW}[3/6] Generating gateway token...${NC}"
GATEWAY_TOKEN=$(openssl rand -hex 32)
echo -e "${GREEN}✓ Gateway token generated${NC}"

# Step 4: Create OpenClaw config
echo ""
echo -e "${YELLOW}[4/6] Creating OpenClaw configuration...${NC}"

mkdir -p "$OPENCLAW_DIR"

# Save gateway token
echo "OPENCLAW_GATEWAY_TOKEN=${GATEWAY_TOKEN}" > "$OPENCLAW_DIR/.gateway-token"
chmod 600 "$OPENCLAW_DIR/.gateway-token"

# Create main config
cat > "$OPENCLAW_DIR/openclaw.json" << EOF
{
  "env": {
    "KIMI_API_KEY": "${KIMI_API_KEY}"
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
        "prompt": "Read HEARTBEAT.md if it exists. Check Mission Control for tasks. If nothing needs attention, reply HEARTBEAT_OK."
      }
    },
    "list": [
      {
        "id": "jarvis",
        "default": true,
        "workspace": "${MISSION_CONTROL_DIR}/agents/jarvis"
      },
      {
        "id": "shuri",
        "workspace": "${MISSION_CONTROL_DIR}/agents/shuri"
      },
      {
        "id": "fury",
        "workspace": "${MISSION_CONTROL_DIR}/agents/fury"
      },
      {
        "id": "vision",
        "workspace": "${MISSION_CONTROL_DIR}/agents/vision"
      },
      {
        "id": "loki",
        "workspace": "${MISSION_CONTROL_DIR}/agents/loki"
      },
      {
        "id": "quill",
        "workspace": "${MISSION_CONTROL_DIR}/agents/quill"
      },
      {
        "id": "wanda",
        "workspace": "${MISSION_CONTROL_DIR}/agents/wanda"
      },
      {
        "id": "pepper",
        "workspace": "${MISSION_CONTROL_DIR}/agents/pepper"
      },
      {
        "id": "friday",
        "workspace": "${MISSION_CONTROL_DIR}/agents/friday"
      },
      {
        "id": "wong",
        "workspace": "${MISSION_CONTROL_DIR}/agents/wong"
      }
    ]
  },
  "gateway": {
    "mode": "local",
    "port": ${GATEWAY_PORT},
    "auth": {
      "mode": "token",
      "token": "${GATEWAY_TOKEN}"
    }
  }
}
EOF

chmod 600 "$OPENCLAW_DIR/openclaw.json"
echo -e "${GREEN}✓ Configuration created at ${OPENCLAW_DIR}/openclaw.json${NC}"

# Step 5: Setup agent workspaces
echo ""
echo -e "${YELLOW}[5/6] Setting up agent workspaces...${NC}"

AGENTS=("jarvis" "shuri" "fury" "vision" "loki" "quill" "wanda" "pepper" "friday" "wong")

for agent in "${AGENTS[@]}"; do
  AGENT_DIR="${MISSION_CONTROL_DIR}/agents/${agent}"
  
  # Create directories
  mkdir -p "${AGENT_DIR}/memory/daily"
  
  # Symlink HEARTBEAT.md if not exists
  if [[ ! -L "${AGENT_DIR}/HEARTBEAT.md" ]] && [[ ! -f "${AGENT_DIR}/HEARTBEAT.md" ]]; then
    ln -sf ../HEARTBEAT.md "${AGENT_DIR}/HEARTBEAT.md"
  fi
  
  # Create WORKING.md if not exists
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
  
  # Create MEMORY.md if not exists
  if [[ ! -f "${AGENT_DIR}/memory/MEMORY.md" ]]; then
    cat > "${AGENT_DIR}/memory/MEMORY.md" << 'MEMORY_EOF'
# Long-Term Memory

## Key Learnings

- (none yet)

## Important Decisions

- (none yet)

## Reference Notes

- (none yet)
MEMORY_EOF
  fi
done

echo -e "${GREEN}✓ Agent workspaces ready${NC}"

# Step 6: Start gateway
echo ""
echo -e "${YELLOW}[6/6] Starting OpenClaw gateway...${NC}"

# Kill existing gateway if running
tmux kill-session -t openclaw-gateway 2>/dev/null || true
sleep 1

# Start gateway in tmux
tmux new-session -d -s openclaw-gateway \
  "source ${OPENCLAW_DIR}/.gateway-token && export OPENCLAW_GATEWAY_TOKEN && openclaw gateway --port ${GATEWAY_PORT} --verbose 2>&1 | tee /tmp/openclaw-gateway.log"

sleep 3

# Verify gateway is running
if tmux has-session -t openclaw-gateway 2>/dev/null; then
  echo -e "${GREEN}✓ Gateway started on port ${GATEWAY_PORT}${NC}"
else
  echo -e "${RED}✗ Failed to start gateway${NC}"
  echo "Check logs: cat /tmp/openclaw-gateway.log"
  exit 1
fi

# Create helper script
cat > "${MISSION_CONTROL_DIR}/scripts/openclaw-agent.sh" << 'HELPER_EOF'
#!/bin/bash
# Helper script to run OpenClaw agent commands
# Usage: ./scripts/openclaw-agent.sh <agent> <message>

AGENT="${1:-jarvis}"
MESSAGE="${2:-Hello, who are you?}"

# Source credentials
source ~/.openclaw/.gateway-token
export OPENCLAW_GATEWAY_TOKEN
export KIMI_API_KEY=$(grep KIMI_API_KEY ~/.openclaw/openclaw.json 2>/dev/null | sed 's/.*: "\([^"]*\)".*/\1/' || echo "")

openclaw agent --agent "$AGENT" --message "$MESSAGE" --local
HELPER_EOF
chmod +x "${MISSION_CONTROL_DIR}/scripts/openclaw-agent.sh"

# Summary
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║      Setup Complete!                                         ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}Configuration:${NC}"
echo "  Config:        ${OPENCLAW_DIR}/openclaw.json"
echo "  Gateway Token: ${OPENCLAW_DIR}/.gateway-token"
echo "  Gateway Port:  ${GATEWAY_PORT}"
echo "  Model:         kimi-coding/k2p5 (Kimi K2.5)"
echo ""
echo -e "${BLUE}Agents (10):${NC}"
echo "  jarvis (Lead), shuri, fury, vision, loki,"
echo "  quill, wanda, pepper, friday, wong"
echo ""
echo -e "${BLUE}Commands:${NC}"
echo "  # List agents"
echo "  openclaw agents list"
echo ""
echo "  # Chat with an agent"
echo "  ./scripts/openclaw-agent.sh jarvis \"What are your specialties?\""
echo ""
echo "  # Or manually:"
echo "  source ~/.openclaw/.gateway-token"
echo "  export OPENCLAW_GATEWAY_TOKEN"
echo "  openclaw agent --agent jarvis --message \"Hello\" --local"
echo ""
echo "  # View gateway logs"
echo "  tmux attach -t openclaw-gateway"
echo "  # or: tail -f /tmp/openclaw-gateway.log"
echo ""
echo "  # Restart gateway"
echo "  tmux kill-session -t openclaw-gateway"
echo "  ./scripts/setup-openclaw.sh"
echo ""

# Quick test
echo -e "${YELLOW}Testing connection...${NC}"
source "${OPENCLAW_DIR}/.gateway-token"
export OPENCLAW_GATEWAY_TOKEN
export KIMI_API_KEY

RESPONSE=$(openclaw agent --agent jarvis --message "Say 'Mission Control ready' in exactly 3 words." --local 2>&1 | head -1)
if [[ "$RESPONSE" == *"Mission"* ]] || [[ "$RESPONSE" == *"ready"* ]] || [[ "$RESPONSE" == *"Control"* ]]; then
  echo -e "${GREEN}✓ Test passed: ${RESPONSE}${NC}"
else
  echo -e "${YELLOW}Response: ${RESPONSE}${NC}"
fi

echo ""
echo -e "${GREEN}🦞 OpenClaw is ready for Mission Control!${NC}"
