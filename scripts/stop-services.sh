#!/bin/bash
#
# Stop all Mission Control services
# Usage: ./scripts/stop-services.sh
#

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}Stopping Mission Control services...${NC}"

sessions=("agent-api" "agent-daemon" "mc-ui" "openclaw-gateway")

for session in "${sessions[@]}"; do
  if tmux has-session -t "$session" 2>/dev/null; then
    echo -e "${RED}→ Stopping $session${NC}"
    tmux kill-session -t "$session"
  else
    echo -e "${YELLOW}→ $session: not running${NC}"
  fi
done

echo ""
echo -e "${GREEN}✓ Services stopped${NC}"
