#!/bin/bash
#
# Mission Control - Setup OpenClaw Crons
#
# Jarvis scrum master heartbeat is handled by the daemon (15 min interval).
# Heimdall event processing is handled by the daemon (30s poller).
# All other agents wake on ping (mentions, assignments, subscriptions).
#
# Only the daily standup needs an OpenClaw cron.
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

echo -e "${BLUE}Setting up OpenClaw crons...${NC}"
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

# Daily standup summary
echo -e "${YELLOW}Adding daily-standup (23:30 UTC)${NC}"
openclaw cron add \
  --name "daily-standup" \
  --agent jarvis \
  --session isolated \
  --wake now \
  --cron "30 23 * * *" \
  --message "Generate daily standup: mc activity --limit 50. Summarize completed, in-progress, blocked tasks." \
  >/dev/null 2>&1

echo ""
echo -e "${GREEN}✓ Crons configured${NC}"
echo -e "  • daily-standup (Jarvis, 23:30 UTC)"
echo -e "  • Jarvis scrum heartbeat: handled by daemon (15 min)"
echo -e "  • Heimdall poller: handled by daemon (30s)"
echo -e "  • Other agents: wake on ping"
echo ""
openclaw cron list
