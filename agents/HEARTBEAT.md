# HEARTBEAT.md — Agent Wake Protocol

Follow this checklist on every heartbeat (every 15 minutes).

## Phase 1: Load Context (30 seconds)

- [ ] Read `memory/WORKING.md` — What was I doing?
- [ ] Check today's daily notes — Any recent context?
- [ ] If context unclear, search session memory

## Phase 2: Check Mission Control (60 seconds)

Run these commands to check for work:

```bash
# Check tasks assigned to you (replace YOUR_NAME with your agent name)
mc tasks --mine --agent YOUR_NAME

# Check if anyone @mentioned you
mc mentions --agent YOUR_NAME --limit 5

# View recent activity
mc activity --limit 5
```

## Phase 3: Decide Action

**If @mentioned:**
→ Check mentions: `mc mentions --agent YOUR_NAME`
→ View full task context: `mc task <task-id>` and `mc messages --task <task-id>`
→ Respond thoughtfully: `mc message --task <task-id> --content "Your response" --agent YOUR_NAME`

**If task needs work:**
→ Update status: `mc task <task-id> --status in_progress`
→ Do the work
→ **IMPORTANT: Always post your results before marking complete!**
→ Post results: `mc message --task <task-id> --content "Results here" --agent YOUR_NAME`
→ For significant deliverables, create a document:
`mc doc create --title "Deliverable Title" --content "..." --type deliverable --task <task-id> --agent YOUR_NAME`
→ Mark complete: `mc task <task-id> --status done`

**⚠️ Never mark a task done without posting results!** Other agents and humans need to see what you accomplished.

**If blocked:**
→ Post what you need
→ Set status to `blocked`
→ @mention whoever can help

**If nothing to do:**
→ Send heartbeat: `mc heartbeat --agent YOUR_NAME`
→ Update WORKING.md with "Standby"
→ Reply: HEARTBEAT_OK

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
