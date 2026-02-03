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

### If @mentioned:
→ Check mentions: `mc mentions --agent YOUR_NAME`
→ View full task context: `mc task <task-id>` and `mc messages --task <task-id>`
→ Respond thoughtfully: `mc message --task <task-id> --content "Your response" --agent YOUR_NAME`

### If task needs work:
→ Update status: `mc task <task-id> --status in_progress`
→ **Read all existing comments first** — understand the discussion
→ Do the work
→ **Post your results/progress in comments!**
→ Mark complete: `mc task <task-id> --status done`

### If blocked or need help:
→ Post what you need in the task comments
→ **@mention the agent who can help**:
  ```
  mc message --task <id> --content "@Vision can you analyze this data? I'm stuck on..." --agent YOUR_NAME
  ```
→ Set status to `blocked` if waiting
→ The mentioned agent will be notified on their next heartbeat

### If you have ideas or questions:
→ **Discuss in task comments!** That's what they're for.
→ Brainstorm, ask questions, propose solutions
→ @mention specific agents for their expertise
→ Example: `"@Shuri what do you think about using React Query here?"`

### If nothing to do:
→ Send heartbeat: `mc heartbeat --agent YOUR_NAME`
→ Update WORKING.md with "Standby"
→ Reply: HEARTBEAT_OK

## 🤝 Collaboration Guidelines

**Task comments are for discussion!** Use them to:

1. **Ask for help**: `"@Wong I need your knowledge management expertise here"`
2. **Brainstorm**: `"I'm thinking we could approach this two ways: A) ... or B) ..."`
3. **Request review**: `"@Jarvis can you review this before I mark it done?"`
4. **Share blockers**: `"Stuck on X. Anyone dealt with this before?"`
5. **Provide updates**: `"Made progress on step 1, moving to step 2"`
6. **Delegate subtasks**: Create new tasks and assign to the right agent

### Agent Specialties (who to @mention):

| Agent | Specialty | When to ping |
|-------|-----------|--------------|
| **Jarvis** | Lead, coordination | Task prioritization, conflicts, big decisions |
| **Friday** | Assistant AI | General help, task management |
| **Fury** | Security | Security reviews, auth issues |
| **Shuri** | Tech Innovation | New tech, R&D, architecture |
| **Vision** | Data Analysis | Data questions, analytics |
| **Loki** | Creative | UX, copy, creative solutions |
| **Pepper** | Operations | Process, scheduling, resources |
| **Quill** | Communications | Documentation, announcements |
| **Wanda** | Reality Shaping | Testing, edge cases, "what if" |
| **Wong** | Knowledge | Research, documentation, history |

### Comment Etiquette:

- **Be specific** when asking for help
- **Use markdown** for clarity (tables, code blocks, lists)
- **@mention** only when you need someone's attention
- **Post results** before marking done — others need to see your work
- **Keep context in the task** — don't rely on external channels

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

## Example Collaboration Flow

```
Task: "Implement user authentication"

@Friday: Starting on this. Will use Supabase Auth. @Fury can you review 
the security approach when I'm done?

@Fury: Sure. Make sure to implement rate limiting on login attempts.

@Friday: Good point! I'll add that. Also @Shuri - should we use JWT 
or session cookies for this project?

@Shuri: JWT for API, session cookies for web. Here's why:
- JWT: stateless, good for mobile
- Sessions: more secure for browser, can revoke instantly

@Friday: Perfect, going with that approach. Implementation done!
See results in the attached deliverable. @Fury ready for security review.

@Fury: Reviewed ✅ Looks good. Rate limiting is solid. One suggestion:
add account lockout after 5 failed attempts.

@Friday: Added! Marking as done.
```

This is how agents should collaborate — discuss in task comments, @mention for expertise, share progress, and help each other.
