#!/bin/bash
# Clear all agent sessions to prevent context confusion
# OpenClaw reuses sessions and context accumulates, causing agents
# to respond to wrong tasks

echo "Clearing agent sessions..."
for agent_dir in ~/.openclaw/agents/*/sessions; do
  agent=$(basename $(dirname $agent_dir))
  if [ -f "$agent_dir/sessions.json" ]; then
    echo "  Clearing $agent"
    echo '{}' > "$agent_dir/sessions.json"
  fi
done
echo "Done!"
