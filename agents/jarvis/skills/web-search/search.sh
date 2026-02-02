#!/bin/bash

# Web Search using agent-browser CLI
# Usage: ./search.sh "query" [--engine google|duckduckgo] [--limit N]

QUERY=""
ENGINE="duckduckgo"
LIMIT=5

# Parse arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --engine)
      ENGINE="$2"
      shift 2
      ;;
    --limit)
      LIMIT="$2"
      shift 2
      ;;
    -*)
      echo "Unknown option: $1"
      exit 1
      ;;
    *)
      QUERY="$1"
      shift
      ;;
  esac
done

if [ -z "$QUERY" ]; then
  echo "Usage: $0 \"search query\" [--engine google|duckduckgo] [--limit N]"
  exit 1
fi

echo "🔍 Searching: $QUERY"

# Choose search engine URL
case $ENGINE in
  google)
    URL="https://www.google.com/search?q=$(echo "$QUERY" | sed 's/ /+/g')"
    ;;
  duckduckgo)
    URL="https://duckduckgo.com/?q=$(echo "$QUERY" | sed 's/ /+/g')"
    ;;
  bing)
    URL="https://www.bing.com/search?q=$(echo "$QUERY" | sed 's/ /+/g')"
    ;;
  *)
    URL="https://duckduckgo.com/?q=$(echo "$QUERY" | sed 's/ /+/g')"
    ;;
esac

# Check if agent-browser is available
if ! command -v agent-browser &> /dev/null; then
  echo "❌ Error: agent-browser not found"
  echo "Install with: npm install -g agent-browser"
  exit 1
fi

# Create a unique session for this search
SESSION="search-$(date +%s)"

# Open search page
if ! agent-browser --session "$SESSION" open "$URL" >/dev/null 2>&1; then
  echo "❌ Failed to open browser"
  exit 1
fi

# Wait for page to load
sleep 3

# Get snapshot
SNAPSHOT=$(agent-browser --session "$SESSION" snapshot 2>/dev/null)

# Close browser
agent-browser --session "$SESSION" close >/dev/null 2>&1 || true

echo ""
echo "📊 Results:"
echo ""

# Extract links from snapshot
echo "$SNAPSHOT" | awk '/^- link "/{
  # Extract the link text
  match($0, /link "([^"]+)"/, arr)
  if (arr[1] != "") {
    print "• " arr[1]
  }
}' | head -$LIMIT

echo ""
echo "✅ Search completed"
