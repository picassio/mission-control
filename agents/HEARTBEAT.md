# HEARTBEAT.md — Agent Wake Protocol

Follow this checklist on every heartbeat (every 15 minutes).

## Phase 1: Load Context (30 seconds)

- [ ] Read `memory/WORKING.md` — What was I doing?
- [ ] Check today's daily notes — Any recent context?
- [ ] If context unclear, search session memory

## Phase 2: Check Mission Control (60 seconds)

- [ ] `mc mentions --unread` — Am I @mentioned anywhere?
- [ ] `mc tasks --mine` — What's assigned to me?
- [ ] `mc activity --recent` — Anything I should know about?

## Phase 3: Decide Action

**If @mentioned:**
→ Read the full context
→ Respond thoughtfully
→ Mark mention as read

**If task needs work:**
→ Update status to `in_progress`
→ Do the work
→ Post progress/completion
→ Update status appropriately

**If blocked:**
→ Post what you need
→ Set status to `blocked`
→ @mention whoever can help

**If nothing to do:**
→ `mc heartbeat` (reports HEARTBEAT_OK)
→ Update WORKING.md with "Standby"

## Phase 4: Update Memory

- [ ] Update `memory/WORKING.md` with current state
- [ ] Add timestamped entry to today's daily notes
- [ ] If important decision made, note in MEMORY.md

## Timing Guidelines

- **Total heartbeat**: 2-5 minutes max
- **If task requires deep work**: Continue past heartbeat window
- **If idle**: Complete in under 1 minute

## Output Format

Always end heartbeat with one of:

```
✅ HEARTBEAT_OK — No pending work
🔄 HEARTBEAT_WORKING — Task in progress: [brief description]
🚫 HEARTBEAT_BLOCKED — Waiting on: [what you need]
```

## Cost Efficiency

- Don't over-process when idle
- Quick scan, quick decision
- Save deep thinking for actual tasks
