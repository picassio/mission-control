# Web Search Skill

Search the internet using browser automation via `agent-browser` CLI.

## Installation

The `agent-browser` CLI should be available in your PATH:

```bash
which agent-browser
```

If not installed:

```bash
npm install -g agent-browser
agent-browser install
```

## Usage

### Quick Search

```bash
# Search Google
./skills/web-search/search.sh "bitcoin price today"

# Search with specific engine
./skills/web-search/search.sh "openai news" --engine duckduckgo

# Limit results
./skills/web-search/search.sh "weather in Tokyo" --limit 5
```

### From Agent

When an agent needs to search:

1. Run the search script:

```bash
skills/web-search/search.sh "your query here"
```

2. The script will:
   - Open search engine (Google/DuckDuckGo)
   - Enter query
   - Extract search results
   - Return formatted results

## How It Works

1. `agent-browser open` - Navigate to search engine
2. `agent-browser fill` - Enter search query
3. `agent-browser press Enter` - Submit search
4. `agent-browser snapshot` - Get page structure
5. `agent-browser eval` - Extract result data with JavaScript

## Examples

### Example 1: Search Bitcoin Price

```bash
$ ./skills/web-search/search.sh "bitcoin price today"

🔍 Searching: bitcoin price today

Results:
1. Bitcoin Price | BTC Price Index - CoinDesk
   $78,894.00 USD (+2.3%)
   https://www.coindesk.com/...

2. BTC USD - Bitcoin Price - TradingView
   Current: $78,850 | 24h High: $79,200
   https://www.tradingview.com/...
```

### Example 2: Search News

```bash
$ ./skills/web-search/search.sh "latest AI news" --limit 3

🔍 Searching: latest AI news

Results:
1. OpenAI releases GPT-5 with breakthrough features
   TechCrunch - 2 hours ago
   https://techcrunch.com/...

2. Google announces new AI model
   The Verge - 4 hours ago
   https://www.theverge.com/...
```

## Troubleshooting

### Browser not found

```bash
agent-browser install --with-deps
```

### Headless mode issues

The script runs in headless mode by default. For debugging:

```bash
agent-browser open google.com --headed
```

## Dependencies

- `agent-browser` CLI
- Chrome/Chromium/Edge browser

## Notes

- Search results depend on search engine's anti-bot protection
- DuckDuckGo may work better than Google for automation
- Rate limiting may apply
