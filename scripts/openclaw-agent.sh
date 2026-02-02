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
