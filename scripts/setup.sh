#!/bin/bash
#
# Mission Control - Full Setup Script
# Sets up everything: Supabase, OpenClaw, mc CLI, agent daemon, UI
#
# Prerequisites:
#   - Docker & Docker Compose
#   - Node.js / Bun
#   - KIMI_API_KEY environment variable
#
# Usage:
#   ./scripts/setup.sh
#

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

echo -e "${BLUE}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║         Mission Control - Full Setup                         ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Check prerequisites
echo -e "${YELLOW}Checking prerequisites...${NC}"

if ! command -v docker &> /dev/null; then
  echo -e "${RED}✗ Docker not found. Please install Docker.${NC}"
  exit 1
fi

if ! command -v bun &> /dev/null; then
  echo -e "${YELLOW}→ Installing Bun...${NC}"
  curl -fsSL https://bun.sh/install | bash
  export PATH="$HOME/.bun/bin:$PATH"
fi

echo -e "${GREEN}✓ Prerequisites OK${NC}"
echo ""

# Install dependencies
echo -e "${YELLOW}[1/5] Installing dependencies...${NC}"
cd "$PROJECT_DIR"
bun install
echo -e "${GREEN}✓ Dependencies installed${NC}"
echo ""

# Setup Supabase
echo -e "${YELLOW}[2/5] Setting up Supabase...${NC}"
"$SCRIPT_DIR/supabase.sh" start
echo -e "${GREEN}✓ Supabase ready${NC}"
echo ""

# Setup OpenClaw (includes mc CLI and skill)
echo -e "${YELLOW}[3/5] Setting up OpenClaw...${NC}"
"$SCRIPT_DIR/setup-openclaw.sh"
echo -e "${GREEN}✓ OpenClaw ready${NC}"
echo ""

# Sync skills from OpenClaw
echo -e "${YELLOW}[4/8] Syncing skills from OpenClaw...${NC}"
cd "$PROJECT_DIR"
source .env.local 2>/dev/null || true
export SUPABASE_URL="${SUPABASE_URL:-$VITE_SUPABASE_URL}"
bun run scripts/sync-openclaw-skills.ts 2>/dev/null || echo -e "${YELLOW}⚠ Skills sync may need manual run${NC}"
echo -e "${GREEN}✓ Skills synced${NC}"
echo ""

# Setup crons
echo -e "${YELLOW}[5/8] Setting up agent heartbeat crons...${NC}"
"$SCRIPT_DIR/setup-crons.sh" 2>/dev/null || echo -e "${YELLOW}⚠ Crons may need manual setup${NC}"
echo -e "${GREEN}✓ Crons configured${NC}"
echo ""

# Start agent API server
echo -e "${YELLOW}[6/8] Starting agent API server...${NC}"
tmux kill-session -t agent-api 2>/dev/null || true
sleep 1

tmux new-session -d -s agent-api \
  "cd $PROJECT_DIR && source .env.local && export SUPABASE_URL=\$VITE_SUPABASE_URL && bun run scripts/agent-api-server.ts 2>&1 | tee /tmp/agent-api.log"

sleep 2
if tmux has-session -t agent-api 2>/dev/null; then
  echo -e "${GREEN}✓ Agent API server started (port 3002)${NC}"
else
  echo -e "${YELLOW}⚠ Agent API server may need manual start${NC}"
fi
echo ""

# Start agent daemon
echo -e "${YELLOW}[7/8] Starting agent daemon (instant triggers)...${NC}"
tmux kill-session -t agent-daemon 2>/dev/null || true
sleep 1

# Load env vars
if [[ -f "$PROJECT_DIR/.env.local" ]]; then
  source "$PROJECT_DIR/.env.local"
  export SUPABASE_URL="${SUPABASE_URL:-$VITE_SUPABASE_URL}"
fi

tmux new-session -d -s agent-daemon \
  "cd $PROJECT_DIR && source .env.local && export SUPABASE_URL=\$VITE_SUPABASE_URL && bun run scripts/agent-daemon.ts 2>&1 | tee /tmp/agent-daemon.log"

sleep 2
if tmux has-session -t agent-daemon 2>/dev/null; then
  echo -e "${GREEN}✓ Agent daemon started${NC}"
else
  echo -e "${YELLOW}⚠ Agent daemon may need manual start${NC}"
fi
echo ""

# Start UI
echo -e "${YELLOW}[8/8] Starting UI...${NC}"
tmux kill-session -t mc-ui 2>/dev/null || true
sleep 1

tmux new-session -d -s mc-ui \
  "cd $PROJECT_DIR && bun run dev --host 0.0.0.0 2>&1 | tee /tmp/mc-ui.log"

sleep 3
echo -e "${GREEN}✓ UI started${NC}"
echo ""

# Summary
echo -e "${GREEN}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║         Mission Control Ready!                               ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}Services Running:${NC}"
echo "  • Supabase API:     http://localhost:8000"
echo "  • Supabase Studio:  http://localhost:3001"
echo "  • Mission Control:  http://localhost:3002"
echo "  • OpenClaw Gateway: ws://localhost:18789"
echo ""
echo -e "${BLUE}tmux Sessions:${NC}"
echo "  • mc-ui            - UI dev server"
echo "  • openclaw-gateway - OpenClaw gateway"
echo "  • agent-api        - Agent management API (port 3002)"
echo "  • agent-daemon     - Task trigger daemon"
echo ""
echo -e "${BLUE}Default Login:${NC}"
echo "  Email:    admin@mission-control.local"
echo "  Password: (the password you set via ADMIN_PASSWORD)"
echo ""
echo -e "${BLUE}Commands:${NC}"
echo "  mc tasks              # List tasks"
echo "  mc agents             # List agents with skills"
echo "  mc skills             # List available skills"
echo "  mc status             # Agent status"
echo "  tmux attach -t mc-ui  # View UI logs"
echo ""
echo -e "${GREEN}🚀 Open http://localhost:3002 to start!${NC}"
