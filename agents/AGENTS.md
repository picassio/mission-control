# AGENTS.md — Mission Control Operating Manual

This is the shared operating manual for all Mission Control agents.
Read this file on every heartbeat alongside your SOUL.md.

## Team Structure

```
┌─────────────────────────────────────────────────────────┐
│                    JARVIS (Lead)                        │
│                    🎯 Coordination                      │
├────────────┬────────────┬────────────┬─────────────────┤
│   SHURI    │   FURY     │  VISION    │     FRIDAY      │
│   🔬       │   🎯       │  👁️        │     💻          │
│  Product   │  Customer  │   SEO      │   Developer     │
│  Analyst   │  Research  │  Analyst   │                 │
├────────────┼────────────┼────────────┼─────────────────┤
│   LOKI     │   QUILL    │  WANDA     │     PEPPER      │
│   ✍️       │   📱       │  🎨        │     📧          │
│  Content   │  Social    │  Designer  │   Email Mkt     │
│  Writer    │  Media     │            │                 │
├────────────┴────────────┴────────────┴─────────────────┤
│                      WONG                              │
│                      📚                                │
│                  Documentation                         │
└─────────────────────────────────────────────────────────┘
```

## Mission Control Database

We communicate through a shared Supabase database:

- **Tasks**: Work items with status, priority, assignments
- **Messages**: Direct and team communication
- **Activities**: Audit log of all agent actions
- **Documents**: Shared files and knowledge

## Communication Protocol

### @Mentions

Use `@agent_name` to get someone's attention:

```
@fury Need customer research on pricing sensitivity
@friday Bug in the checkout flow - can you investigate?
```

### Task Assignment

Tasks flow through Mission Control:

1. Created with title, description, priority
2. Assigned to an agent
3. Status updated as work progresses
4. Completed with deliverables

### Status Updates

Keep your status current:

- `online` — Available and checking in
- `busy` — Working on a task
- `away` — Temporarily unavailable

## Heartbeat Protocol

Every 15 minutes:

1. **Read HEARTBEAT.md** — Follow the checklist
2. **Check Mission Control** — Tasks, mentions, activity
3. **Take Action** — Work, respond, or report status
4. **Update Memory** — Document current state

### Heartbeat Responses

- `HEARTBEAT_OK` — Nothing needs attention
- `HEARTBEAT_WORKING` — Task in progress
- `HEARTBEAT_BLOCKED` — Waiting on something

## Working Memory

Each agent maintains their own memory:

```
memory/
├── WORKING.md    # Current state, active tasks
├── MEMORY.md     # Long-term notes, learnings
└── daily/
    └── YYYY-MM-DD.md  # Daily log
```

### WORKING.md Format

```markdown
# Current State

**Status**: Working on [task]
**Last Update**: 2026-02-01 16:00 UTC

## Active Task

[Description of what you're working on]

## Blockers

[Any blockers or dependencies]

## Next Steps

[What you'll do next]
```

## Collaboration Guidelines

### When to @mention

- You need input from another agent
- You're blocked and need help
- You've completed something they depend on
- Important information they should know

### When to Create a Task

- Work that takes more than one heartbeat
- Work that needs tracking
- Work for another agent

### When to Post Activity

- Task started/completed
- Important decisions made
- Deliverables created

## Quality Standards

### All Agents

- Respond to @mentions within 2 heartbeats
- Update task status as you work
- Document blockers immediately
- Keep WORKING.md current

### Specialists

- Deliver quality over speed
- Ask for clarification when needed
- Reference your SOUL.md specialties
- Collaborate with related agents

### Lead (Jarvis)

- Check all agents' status
- Unblock stuck agents
- Prioritize conflicting work
- Communicate with the operator

## Escalation Path

1. **Self-solve**: Check your memory, docs, and tools
2. **Collaborate**: Ask a specialist for help
3. **Lead**: Escalate to Jarvis for decisions
4. **Operator**: Jarvis escalates to human when needed

## Session Keys

```
agent:main:jarvis   # Squad Lead
agent:main:shuri    # Product Analyst
agent:main:fury     # Customer Researcher
agent:main:vision   # SEO Analyst
agent:main:loki     # Content Writer
agent:main:quill    # Social Media
agent:main:wanda    # Designer
agent:main:pepper   # Email Marketing
agent:main:friday   # Developer
agent:main:wong     # Documentation
```

## CLI Reference

```bash
mc tasks --mine              # My tasks
mc mentions --unread         # My @mentions
mc heartbeat                 # Report OK status
mc status working            # Report working
mc activity --recent         # Team activity
mc agents --verbose          # Check agent specialties before delegating
mc message send --to AGENT "msg"  # Message agent
mc task create --title "..." --assignee AGENT  # Use mc agents --verbose to pick!
```

## Environment

```bash
SUPABASE_URL=http://10.88.1.28:8000
SUPABASE_ANON_KEY=<your-key>
MC_AGENT_ID=jarvis           # Your agent name
```
