#!/bin/bash
#
# Start all Mission Control services
# Usage: ./scripts/start-services.sh
#

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}Starting Mission Control services...${NC}"
echo ""

cd "$PROJECT_DIR"

# Load environment
if [ -f .env.local ]; then
  source .env.local
  export SUPABASE_URL=$VITE_SUPABASE_URL
else
  echo -e "${RED}✗ .env.local not found. Run setup first.${NC}"
  exit 1
fi

# Function to start a tmux session if not exists
start_session() {
  local name=$1
  local cmd=$2
  
  if tmux has-session -t "$name" 2>/dev/null; then
    echo -e "${YELLOW}→ $name: already running${NC}"
  else
    echo -e "${GREEN}→ Starting $name...${NC}"
    tmux new-session -d -s "$name" "cd $PROJECT_DIR && source .env.local && export SUPABASE_URL=\$VITE_SUPABASE_URL && $cmd"
  fi
}

# Start services
echo -e "${YELLOW}[1/4] Agent API Server (port 3002)${NC}"
start_session "agent-api" "bun run scripts/agent-api-server.ts"

echo -e "${YELLOW}[2/4] Agent Daemon${NC}"
start_session "agent-daemon" "bun run scripts/agent-daemon.ts 2>&1 | tee /tmp/agent-daemon.log"

echo -e "${YELLOW}[3/4] UI Dev Server (port 3000)${NC}"
start_session "mc-ui" "bun run dev --host 0.0.0.0"

echo -e "${YELLOW}[4/4] OpenClaw Gateway (port 18789)${NC}"
if tmux has-session -t "openclaw-gateway" 2>/dev/null; then
  echo -e "${YELLOW}→ openclaw-gateway: already running${NC}"
else
  echo -e "${GREEN}→ Starting openclaw-gateway...${NC}"
  tmux new-session -d -s "openclaw-gateway" "openclaw gateway run"
fi

echo ""
echo -e "${GREEN}✓ All services started${NC}"
echo ""
echo "Services:"
echo "  • UI:          http://localhost:3000"
echo "  • Agent API:   http://localhost:3002"
echo "  • Supabase:    http://localhost:8000"
echo "  • Gateway:     ws://localhost:18789"
echo ""
echo "View logs:"
echo "  tmux attach -t agent-daemon"
echo "  tmux attach -t agent-api"
echo "  tmux attach -t mc-ui"
echo ""
echo "Stop all:"
echo "  ./scripts/stop-services.sh"
