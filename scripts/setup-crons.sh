#!/bin/bash
#
# Mission Control - Setup Agent Heartbeat Crons
# Sets up staggered 15-minute heartbeats for all agents
#
# Requires: OpenClaw gateway running, OPENCLAW_GATEWAY_TOKEN set
#

set -e

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Source gateway token
if [[ -f ~/.openclaw/.gateway-token ]]; then
  source ~/.openclaw/.gateway-token
  export OPENCLAW_GATEWAY_TOKEN
else
  echo "Error: ~/.openclaw/.gateway-token not found"
  echo "Run setup-openclaw.sh first"
  exit 1
fi

echo -e "${BLUE}Setting up agent heartbeat crons...${NC}"
echo ""

# Remove existing heartbeat crons (if re-running)
for cron_id in $(openclaw cron list --json 2>/dev/null | jq -r '.[] | select(.name | endswith("-heartbeat")) | .id' 2>/dev/null); do
  openclaw cron rm --id "$cron_id" 2>/dev/null || true
done

# Staggered schedule (minutes past the hour)
# Each agent wakes 4x per hour at different offsets
declare -A SCHEDULES=(
  ["jarvis"]="0,15,30,45"
  ["shuri"]="2,17,32,47"
  ["fury"]="4,19,34,49"
  ["vision"]="6,21,36,51"
  ["loki"]="8,23,38,53"
  ["quill"]="10,25,40,55"
  ["wanda"]="11,26,41,56"
  ["pepper"]="12,27,42,57"
  ["friday"]="13,28,43,58"
  ["wong"]="14,29,44,59"
)

for agent in jarvis shuri fury vision loki quill wanda pepper friday wong; do
  schedule="${SCHEDULES[$agent]}"
  echo -e "${YELLOW}Adding ${agent}-heartbeat (minutes: ${schedule})${NC}"
  
  openclaw cron add \
    --name "${agent}-heartbeat" \
    --agent "$agent" \
    --session isolated \
    --cron "${schedule} * * * *" \
    --message "Check Mission Control: mc tasks --mine --agent ${agent}. Work on assigned tasks or reply HEARTBEAT_OK." \
    >/dev/null 2>&1
done

# Add daily standup
echo -e "${YELLOW}Adding daily-standup (23:30 UTC)${NC}"
openclaw cron add \
  --name "daily-standup" \
  --agent jarvis \
  --session isolated \
  --cron "30 23 * * *" \
  --message "Generate daily standup: mc activity --limit 50. Summarize completed, in-progress, blocked tasks." \
  >/dev/null 2>&1

echo ""
echo -e "${GREEN}✓ All crons configured!${NC}"
echo ""
openclaw cron list
