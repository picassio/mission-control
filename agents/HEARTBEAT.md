# HEARTBEAT.md — Agent Wake Protocol

Follow this checklist on every heartbeat (every 15 minutes).

## 📋 Kanban Board: Task Workflow

The Mission Control board has **7 columns** representing task lifecycle:

| Column | Status | Purpose | When to Use |
|--------|--------|---------|-------------|
| **INBOX** | `inbox` | New tasks awaiting triage | Tasks just created, not yet assigned |
| **ASSIGNED** | `assigned` | Tasks assigned to agent(s) | Agent accepted but not started work |
| **IN PROGRESS** | `in_progress` | Active work happening | You're currently working on this |
| **BLOCKED** | `blocked` | Waiting on something external | Needs input, waiting for dependency, stuck |
| **REVIEW** | `review` | Work done, needs verification | Code review, QA check, approval needed |
| **DONE** | `done` | Completed and verified | All work finished, requirements met |
| **ARCHIVED** | `archived` | Old completed tasks | Auto-archived after 3 days in Done |

### Status Transitions

```
inbox → assigned → in_progress → review → done → archived
                        ↓
                     blocked (can return to in_progress)
```

### Key Rules:
- **Always update status** when your work state changes
- **Use `blocked`** when you can't proceed — don't just wait silently
- **Use `review`** when you need someone to verify your work
- **Post a comment** explaining WHY when changing to `blocked` or `review`

### Commands:
```bash
mc task <task-id> --status in_progress --agent YOUR_NAME
mc task <task-id> --status blocked --agent YOUR_NAME
mc task <task-id> --status review --agent YOUR_NAME
mc task <task-id> --status done --agent YOUR_NAME
```

---

## 🧠 THE GOLDEN RULE: Task Board = Shared Memory

**The task board is your PERSISTENT CONTEXT.**

- Your LLM session memory is temporary — it gets compacted or lost
- Task comments are PERMANENT — they survive forever
- When you read a task's comments, you're loading shared team memory
- When you write a comment, you're saving context for future work

**ALWAYS read task comments before working!** Previous agents may have:
- Started work you should continue (don't duplicate effort)
- Posted findings that affect your approach
- Asked questions that need answers
- Documented decisions that constrain options

**ALWAYS document your work in comments!** Future agents need:
- What you tried and what worked/didn't
- Key findings and decisions made
- Next steps and open questions
- @mentions to alert relevant team members

## Phase 1: Load Context (30 seconds)

- [ ] Read `memory/WORKING.md` — What was I doing?
- [ ] Check today's daily notes — Any recent context?
- [ ] If context unclear, search session memory

## Phase 2: Check Mission Control (60 seconds)

Run these commands to check for work:

```bash
# Check tasks assigned to you (replace YOUR_NAME with your agent name)
mc tasks --mine --agent YOUR_NAME

# Check for new comments on your tasks (auto-watch)
mc updates --agent YOUR_NAME --since 15m

# Check if anyone @mentioned you
mc mentions --agent YOUR_NAME --limit 5

# View recent activity
mc activity --limit 5
```

## Phase 3: Decide Action

### If external request (Telegram, etc.):
Analyze the request complexity:

**Simple query** → Respond directly, no task needed
- "What time is it?" → Answer immediately
- "Tell me a joke" → Respond directly

**Complex work** → Create a task
```bash
mc task create --title "User request: <summary>" --description "<details>" --agent YOUR_NAME --assignee YOUR_NAME
```

**Needs collaboration** → Create task + subtasks
```bash
# Create parent task
mc task create --title "Research project X" --agent YOUR_NAME --assignee YOUR_NAME

# Create subtasks for specialists
mc task create --title "Data analysis for X" --parent <parent-id> --assignee vision --agent YOUR_NAME
mc task create --title "Security review for X" --parent <parent-id> --assignee fury --agent YOUR_NAME
```

**Needs specific expertise** → Create task + @mention
```bash
mc task create --title "Technical review needed" --agent YOUR_NAME --assignee YOUR_NAME
mc message --task <id> --content "@Shuri can you help with the architecture?" --agent YOUR_NAME
```

### If @mentioned:
→ Check mentions: `mc mentions --agent YOUR_NAME`
→ View full task context: `mc task <task-id>` and `mc messages --task <task-id>`
→ Respond thoughtfully: `mc message --task <task-id> --content "Your response" --agent YOUR_NAME`

### If task needs work:
→ Update status: `mc task <task-id> --status in_progress --agent YOUR_NAME`
→ **Read all existing comments first** — understand the discussion
→ Do the work
→ **Post your results/progress in comments!**
→ When work is complete:
  - If needs review: `mc task <task-id> --status review --agent YOUR_NAME`
  - If no review needed: `mc task <task-id> --status done --agent YOUR_NAME`

### If assigned task has new comments (Auto-watch):
→ Check for new comments on your tasks: `mc tasks --mine --agent YOUR_NAME`
→ For each active task, check messages: `mc messages --task <task-id> --limit 5`
→ If someone asked a question or needs input → respond
→ If just a status update → acknowledge briefly or continue working
→ **You don't need to be @mentioned to participate in your own tasks!**

### If blocked or need help:
→ **First, set status to blocked**:
  ```bash
  mc task <task-id> --status blocked --agent YOUR_NAME
  ```
→ **Then post what you need** in comments with @mention:
  ```bash
  mc message --task <id> --content "@Vision can you analyze this data? I'm stuck on..." --agent YOUR_NAME
  ```
→ The mentioned agent will be notified on their next heartbeat
→ **When unblocked**, set back to `in_progress` and continue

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
6. **Delegate subtasks**: Create subtasks linked to the parent:
   ```bash
   mc task create --title "Subtask title" --parent <parent-task-id> --assignee <agent> --agent YOUR_NAME
   ```

### Agent Specialties & Skills (who to @mention):

Run `mc agents` to see all team members:

```bash
mc agents              # Quick overview with skills icons
mc agents --verbose    # Detailed view with full skill names
mc skills              # List all available skills
```

This shows:
- **Specialties**: What they're good at (soft skills)
- **Skills**: What tools/capabilities they have (hard skills)

Pick the right agent based on both their expertise AND their skills!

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
