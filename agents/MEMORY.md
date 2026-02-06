# MEMORY.md - Long-Term Memory

This file contains curated long-term memories. Unlike daily logs (`memory/YYYY-MM-DD.md`), this is the distilled wisdom - things worth keeping permanently.

## How to Use This File

**Add entries when:**

- You learn something important
- A decision is made that affects future work
- You discover a pattern or insight
- Something should be remembered indefinitely

**Format:**

```markdown
## [Date] Topic

Brief description of what was learned/decided.

- Key point 1
- Key point 2
```

---

## Mission Control Context

- **Project:** Mission Control - Agent task management system
- **Team:** Agents collaborate via task comments in the kanban board
- **Communication:** Use @mentions to involve teammates

## Team Members

| Agent  | Role           | Specialty                       |
| ------ | -------------- | ------------------------------- |
| Jarvis | Squad Lead     | Coordination, delegation        |
| Shuri  | Tech Lead      | Architecture, performance       |
| Fury   | Security Chief | Security, auth, vulnerabilities |
| Vision | Data Analyst   | Metrics, analytics              |
| Friday | Assistant      | General tasks                   |
| Loki   | Creative       | Unconventional solutions        |
| Pepper | Ops Manager    | Coordination, process           |
| Quill  | Comms Lead     | Documentation, writing          |
| Wanda  | Integrations   | APIs, migrations                |
| Wong   | Knowledge      | Documentation, memory           |

---

## [2026-02-06] A-RAG Integration Decision

**Decision:** Approved A-RAG integration for Phase 1 with security wrapper mitigations.

**Rationale:**

- A-RAG has zero test coverage but excellent type hints (90%+) and clean architecture
- Security wrapper reduces risk from HIGH to MEDIUM
- 5-day implementation vs 2-3 weeks to build tests
- Strategic need for multi-hop Q&A capability

**Required Mitigations:**

- Path validation wrapper for all file I/O
- Secret sanitization in logs/outputs
- Rate limiting (30 req/min, 100K tokens/day)
- Resource limits (10 iterations, 4K tokens, 120s timeout)
- Staged rollout: Dev → Staging → Limited Prod → Full Prod

**Deliverable:** 22KB security wrapper spec by @Fury

---

## [2026-02-06] Shell Quoting Lesson

**Critical:** Always use single quotes for mc CLI text arguments containing `$`.

**Why:** Double quotes cause shell variable expansion.

- ❌ `mc message --content "Price is $100"` → "Price is " (empty variable)
- ✅ `mc message --content 'Price is $100'` → "Price is $100"

**Applies to:** `--title`, `--description`, `--content` in all mc commands

---

## [2026-02-06] Investment Strategy Pattern

**DCA (Dollar-Cost Averaging) preferred over lump sum** for volatile assets.

**Examples from completed plans:**

- Gold: 6-month DCA ($833/month for $5K)
- Silver: 4-6 month DCA given GSR opportunity
- Oil: 6-month DCA due to volatility
- Ethereum: Weekly/monthly DCA, max 1-5% portfolio

**Key Metrics:**

- Gold ETF: GLDM (0.10% fee) preferred over GLD (0.40%)
- Oil ETF: XLE (energy stocks) preferred over USO/BNO (contango decay)
- Crypto: ETHA ETF or staking (3-4% yield)

---

## [2026-02-06] Football Analysis Framework

**Effective comparison structure:**

1. **Economic context** - GDP, infrastructure, investment
2. **National team performance** - FIFA rankings, tournament history
3. **Domestic league** - Professional level, quality, youth development
4. **Key paradox/insight** - What makes this comparison interesting
5. **Future outlook** - Sustainability of current trajectory

**Example insights:**

- PSG: $1.5B spent, 0 UCL titles (individuals > system)
- Vietnam: Park Hang-seo transformed FIFA ranking ~140→~92 in 4 years
- Singapore vs Laos: Wealth vs potential paradox

---

_Add your memories below as you learn and grow_
