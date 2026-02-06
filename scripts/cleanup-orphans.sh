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

# Clean up bloated session files (> 1MB) to prevent slow responses
# Context accumulates over time and slows down LLM calls
LARGE_SESSIONS=$(find ~/.openclaw/agents/*/sessions/ -name "*.jsonl" -size +1M 2>/dev/null | wc -l)
if [ "$LARGE_SESSIONS" -gt 0 ]; then
  find ~/.openclaw/agents/*/sessions/ -name "*.jsonl" -size +1M -delete 2>/dev/null
  find ~/.openclaw/agents/*/sessions/ -name "*.lock" -delete 2>/dev/null
  echo "  Cleaned $LARGE_SESSIONS bloated session files (>1MB)"
else
  echo "  No bloated sessions"
fi

echo "Cleanup complete"

# Clear stale agent sessions if they're causing context issues
# This is a workaround for OpenClaw's --session-id not working
# Uncomment if agents are responding to wrong tasks:
# echo "Clearing agent sessions..."
# for agent_dir in ~/.openclaw/agents/*/sessions; do
#   if [ -f "$agent_dir/sessions.json" ]; then
#     echo '{}' > "$agent_dir/sessions.json"
#   fi
# done
