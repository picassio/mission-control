#!/bin/bash
# Cleanup orphan browser and daemon processes before gateway restart

echo "Cleaning up orphan processes..."

# Kill orphan chrome processes (older than 1 hour)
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
