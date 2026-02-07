#!/bin/bash
#
# Mission Control - Setup Agent Heartbeat Crons
# Only Jarvis (scrum master) and daily standup need crons.
# All other agents wake on ping (mentions, assignments, subscriptions).
#
# Requires: OpenClaw gateway running, OPENCLAW_GATEWAY_TOKEN set
#

set -e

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

echo -e "${BLUE}Setting up agent crons...${NC}"
echo ""

# Remove existing crons (if re-running)
for cron_id in $(openclaw cron list --json 2>/dev/null | python3 -c "
import json, sys
data = json.load(sys.stdin)
for j in data.get('jobs', []):
    print(j['id'])
" 2>/dev/null); do
  openclaw cron rm "$cron_id" 2>/dev/null || true
done

# Jarvis heartbeat — scrum master oversight every 30 min
echo -e "${YELLOW}Adding jarvis-heartbeat (every 30 min)${NC}"
openclaw cron add \
  --name "jarvis-heartbeat" \
  --agent jarvis \
  --session isolated \
  --cron "0,30 * * * *" \
  --message "Check Mission Control: mc tasks --active. Review blocked tasks, coordinate team, unblock progress." \
  >/dev/null 2>&1

# Daily standup summary
echo -e "${YELLOW}Adding daily-standup (23:30 UTC)${NC}"
openclaw cron add \
  --name "daily-standup" \
  --agent jarvis \
  --session isolated \
  --cron "30 23 * * *" \
  --message "Generate daily standup: mc activity --limit 50. Summarize completed, in-progress, blocked tasks." \
  >/dev/null 2>&1

echo ""
echo -e "${GREEN}✓ Crons configured (Jarvis only — other agents wake on ping)${NC}"
echo ""
openclaw cron list
