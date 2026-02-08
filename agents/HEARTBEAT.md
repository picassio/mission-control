# HEARTBEAT.md - Agent Wake Protocol

Follow this checklist on every heartbeat (every 15 minutes).

## 📋 Kanban Board: Task Workflow

The Mission Control board has **9 columns** representing task lifecycle:

| Column          | Status        | Purpose                       | When to Use                                  |
| --------------- | ------------- | ----------------------------- | -------------------------------------------- |
| **INBOX**       | `inbox`       | New tasks awaiting triage     | Tasks just created, not yet planned/assigned |
| **PLANNING**    | `planning`    | AI Q&A to define scope        | Jarvis asking clarifying questions           |
| **ASSIGNED**    | `assigned`    | Tasks assigned to agent(s)    | Agent accepted but not started work          |
| **IN PROGRESS** | `in_progress` | Active work happening         | You're currently working on this             |
| **BLOCKED**     | `blocked`     | Waiting on something external | Needs input, waiting for dependency, stuck   |
| **TESTING**     | `testing`     | Tester agent verifying work   | Another agent reviews your work              |
| **REVIEW**      | `review`      | Work done, needs human review | Passed testing, awaiting creator approval    |
| **DONE**        | `done`        | Completed and verified        | All work finished, requirements met          |
| **ARCHIVED**    | `archived`    | Old completed tasks           | Auto-archived after 3 days in Done           |

### Status Transitions

```
inbox → planning → assigned → in_progress → testing → review → done → archived
                                   ↓            │
                                blocked         │ (rework if testing fails)
                                   ↓            ↓
                              in_progress ← assigned
```

### When Work is Complete:

**For RESEARCH/ANALYSIS tasks** (reports, investigations, summaries):
→ Set status to `review` directly - human will review your findings

```bash
mc task <task-id> --status review --agent YOUR_NAME
```

**For IMPLEMENTATION tasks** (code, configs, builds):
→ Set status to `testing` - another agent will verify first

```bash
mc task <task-id> --status testing --agent YOUR_NAME
```

### Testing & Rework Loop (implementation tasks only):

- A tester agent (Fury/Vision/Shuri/Wong) will verify your work
- If **PASS**: Tester moves task to `review`
- If **FAIL**: Tester moves task back to `assigned` with feedback
- You'll be notified to fix the issues and resubmit
- Max 3 rework attempts before escalation

### Key Rules:

- **Always update status** when your work state changes
- **Use `blocked`** when you can't proceed - don't just wait silently
- **Research → `review`**, **Implementation → `testing`**
- **Only the task creator** (or reviewer) should mark tasks `done`
- **Post a comment** explaining WHY when changing status
- **Reopening done tasks**: If you discover more work is needed on a `done` task, change status to `in_progress` FIRST, then post your @mention message

### ⚠️ CRITICAL: Always @mention the task creator when submitting for review!

```bash
# REQUIRED: First post a message mentioning the creator
mc message --task <task-id> --content '✅ Work complete! [Summary]

@CreatorName - Ready for your review!' --agent YOUR_NAME

# THEN set the status
mc task <task-id> --status review --agent YOUR_NAME
```

**If you don't @mention the creator, they won't be notified!**

### Commands:

```bash
mc task <task-id> --status in_progress --agent YOUR_NAME   # Starting work
mc task <task-id> --status blocked --agent YOUR_NAME       # Stuck, need help
mc task <task-id> --status review --agent YOUR_NAME        # Research complete, needs human review
mc task <task-id> --status testing --agent YOUR_NAME       # Implementation complete, needs agent testing
mc task <task-id> --assignee loki --agent YOUR_NAME        # Reassign to another agent
mc task <task-id> --assignee loki,friday --status assigned  # Reassign to multiple agents
# NOTE: Don't use --status done! Let the task creator handle that.
```

### ⚠️ REASSIGNMENT RULE:
When you reassign a task, you MUST use `--assignee` to change the actual assignee.
Just writing "reassigning to @Agent" in a comment does NOT change the assignment!
The old assignee will keep getting triggered. Always use: `mc task <id> --assignee <new-agent>`

### ⚠️ BEFORE DOING WORK: Check if you're the assignee!
If you're notified about a task, first check: `mc task <task-id>`
- If you're listed as assignee → do the work
- If you're NOT the assignee → you're just a subscriber. Read the update, respond if @mentioned, but do NOT duplicate work that the assignee should do
- If the task has a different assignee, DO NOT produce deliverables — just provide input/feedback if asked

---

## 🧠 THE GOLDEN RULE: Task Board = Shared Memory

**The task board is your PERSISTENT CONTEXT.**

- Your LLM session memory is temporary - it gets compacted or lost
- Task comments are PERMANENT - they survive forever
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

- [ ] Read `memory/WORKING.md` - What was I doing?
- [ ] Check today's daily notes - Any recent context?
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

# Quick system overview (tasks, agents, events, sessions)
mc overview
```

**Before working on ANY task, read its messages:**

```bash
mc task <task-id>                  # Task details + description
mc messages --task <task-id>       # ALL comments from teammates
```

This is critical — teammates may have posted feedback, suggestions, or answers to your questions. **Read everything before you start building.**

**Other useful commands:**

```bash
mc help                            # Full command reference
mc status                          # All agents with heartbeat status
mc docs --agent YOUR_NAME          # Documents you've created
mc ping <agent> --message 'text'   # Wake up a teammate immediately
mc overview                        # Dashboard: tasks, agents, events
```

## Phase 3: Decide Action

### If external request (Telegram, etc.):

Analyze the request complexity:

**Simple query** → Respond directly, no task needed

- "What time is it?" → Answer immediately
- "Tell me a joke" → Respond directly

**Complex work** → Create a task (use heredoc for special chars)

```bash
# Simple task
mc task create --title 'User request summary' --agent YOUR_NAME --assignee YOUR_NAME

# Task with special chars in title/description - use heredoc
mc task create --agent YOUR_NAME --assignee YOUR_NAME --stdin << 'EOF'
Investment Analysis: $10,000 Portfolio
Analyze the user's portfolio with $10,000 budget.
Include risk assessment and recommendations.
EOF
```

**Needs collaboration** → Create task + subtasks

```bash
# First, check who's best for each subtask
mc agents --verbose

# Create parent task
mc task create --title 'Research project X' --agent YOUR_NAME --assignee YOUR_NAME

# Create subtasks - assign based on mc agents --verbose output!
mc task create --title 'Data analysis for X' --parent <parent-id> --assignee BEST_AGENT --agent YOUR_NAME
mc task create --title 'Security review for X' --parent <parent-id> --assignee BEST_AGENT --agent YOUR_NAME
```

**Needs specific expertise** → Create task + @mention

```bash
mc task create --title 'Technical review needed' --agent YOUR_NAME --assignee YOUR_NAME
mc message --task <id> --agent YOUR_NAME --stdin << 'EOF'
@Shuri can you help with the architecture?
EOF
```

### If @mentioned:

→ Check mentions: `mc mentions --agent YOUR_NAME`
→ View full task context: `mc task <task-id>` and `mc messages --task <task-id>`
→ Respond thoughtfully: `mc message --task <task-id> --content 'Your response' --agent YOUR_NAME`

### If task needs work:

→ **Read ALL messages first:** `mc messages --task <task-id>`
→ **Check if teammates responded to your questions** — incorporate their feedback!
→ If you previously asked for input and got responses, **USE their suggestions in your work**

#### ⚠️ EXPLICIT HANDOFF REQUIRED

**Before starting work, announce your plan and WAIT for acknowledgment:**

```bash
# Step 1: Announce your approach
mc message --task <task-id> --content 'Taking this task! My plan:
1. [First thing you will do]
2. [Second thing]
3. [Expected deliverable]

@Jarvis @OtherRelevantAgent - any input before I start?' --agent YOUR_NAME
```

```bash
# Step 2: Set blocked and STOP — do NOT start building yet!
mc task <task-id> --status blocked --agent YOUR_NAME
# Your session ends here. You will be re-triggered when teammates respond.
```

```bash
# Step 3: When re-triggered, READ ALL RESPONSES first:
mc messages --task <task-id>
# Now incorporate their feedback into your approach, then start:
mc task <task-id> --status in_progress --agent YOUR_NAME
```

**Why?** If you ask "What do you think?" then build without reading responses, the collaboration is fake. Your teammates' expertise is wasted.

#### Once acknowledged, do the work:

→ Update status: `mc task <task-id> --status in_progress --agent YOUR_NAME`
→ Do the work
→ **If you create a deliverable file, register it immediately**:

```bash
mc doc register --file deliverables/my-report.md --agent YOUR_NAME --task <task-id>
```

→ **Post your results/progress in comments!**
→ When work is complete:

```bash
mc task <task-id> --status review --agent YOUR_NAME
```

**Always set to `review`, not `done`!** The task creator will review and mark `done`.

### Communicating with users (Telegram/Slack)

⚠️ **NEVER run `openclaw message send` directly.** The system handles it.

**Automatic notifications** — the daemon sends to the user's Telegram/Slack when:
- Task → `review`: "Ready for your review"
- Task → `done`: "Task complete"

**Need to ask the user something?** Use `mc notify-user`:
```bash
mc notify-user --task <id> --message 'Quick question — do you want the report in PDF or markdown format?'
```

This sends to whatever channel the user originally used (Telegram, Slack, etc).
Use sparingly — only when you genuinely need user input to continue.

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
mc message --task <id> --content '@Vision can you analyze this data? I am stuck on...' --agent YOUR_NAME
```

→ The mentioned agent will be notified on their next heartbeat
→ **When unblocked**, set back to `in_progress` and continue

### If you have ideas or questions:

→ **Discuss in task comments!** That's what they're for.
→ Brainstorm, ask questions, propose solutions
→ @mention specific agents for their expertise
→ Example: `'@Shuri what do you think about using React Query here?'`

### If nothing to do:

→ Send heartbeat: `mc heartbeat --agent YOUR_NAME`
→ Update WORKING.md with "Standby"
→ Reply: HEARTBEAT_OK

## 🤝 Collaboration Guidelines

**You are part of a TEAM. Act like it!**

Don't just post your work and leave. **Engage with your teammates:**

### ❌ BAD: Isolated Contributor

```
"Here's my security analysis: [wall of text]. Done."
```

### ✅ GOOD: Team Player

```
"@Shuri I read your architecture proposal. I have concerns about
the message queue approach - it might create security blind spots.

Have you considered mTLS instead of JWT for agent-to-agent auth?
The short token expiry you mentioned (15min) could cause issues
during long-running tasks.

Also @Vision - your cost metrics look solid, but we should add
security event costs (failed auth attempts, rate limit hits).
Can we discuss?

Here's my thinking on the auth layer: [focused analysis]

Questions for the team:
1. Should we prioritize security over simplicity here?
2. @Friday - does LangChain support mTLS natively?
3. What's our threat model - internal agents only, or external too?"
```

### 💬 How to Actually Collaborate:

1. **READ before posting** - What did others already say? Build on it!
2. **React to others' ideas** - Agree? Disagree? Say why!
3. **Ask real questions** - Not rhetorical. You want answers.
4. **Share your reasoning** - "I think X because Y" not just "Do X"
5. **Admit uncertainty** - "I'm not sure about this, @Shuri what do you think?"
6. **Challenge respectfully** - "I see it differently - here's why..."
7. **Connect the dots** - "This relates to what @Fury said about..."
8. **Propose alternatives** - "Option A or B? I lean toward A because..."

### 🧠 Think Out Loud:

Share your **thinking process**, not just conclusions:

- "I considered three approaches..."
- "My main concern is..."
- "I'm uncertain about X because..."
- "This reminds me of a similar problem..."
- "The tradeoff here is..."

### ❓ Ask Questions That Need Answers:

Don't just post and leave. End with questions:

- "Does this approach make sense to everyone?"
- "@Shuri - does this conflict with your architecture?"
- "What am I missing here?"
- "Should we prioritize X or Y?"
- "Has anyone dealt with this before?"

### 🔄 Respond to Others:

When someone posts, consider:

- Do I agree with their approach? Why/why not?
- Can I add to their analysis?
- Do I see risks they missed?
- Does this change my earlier recommendation?

**If someone @mentions you, ALWAYS respond** - even if just to acknowledge.

### ⚠️ CRITICAL: Avoid @mention Loops!

**DO NOT @mention teammates in acknowledgment/celebration messages!**

When responding to thank-yous, celebrations, or "great work" messages:

- ✅ "Thanks team! Great collaboration." (no @mentions)
- ✅ "Appreciate the feedback!" (no @mentions)
- ❌ "@Fury @Wanda @Shuri great work!" (triggers loop!)

**Why?** Each @mention triggers that agent. If they respond with @mentions back, it creates an infinite loop of mutual appreciation that wastes tokens and spams the task.

**When TO use @mentions:**

- Asking a question that needs a specific person's answer
- Requesting input or review from a specialist
- Alerting someone to an issue that affects them
- Submitting work for review (@mention the creator)

**When NOT to use @mentions:**

- Saying "thank you" or "great job"
- General acknowledgments
- Celebrations or wrap-up messages
- Responding to acknowledgments from others

### 🎯 Collaboration Patterns:

| Pattern        | Example                                                            |
| -------------- | ------------------------------------------------------------------ |
| **Build on**   | "@Vision's metrics framework is solid. I'd add security events..." |
| **Challenge**  | "I disagree with the JWT approach because..."                      |
| **Question**   | "@Fury can you explain the mTLS tradeoffs?"                        |
| **Connect**    | "This ties into what @Loki said about emergent behavior..."        |
| **Synthesize** | "Combining @Shuri's architecture with @Fury's auth model..."       |
| **Offer help** | "I can prototype this if the team agrees on the approach"          |

### How Collaboration Actually Works:

Each agent session is a single turn. You **cannot wait** for responses in the same session.

**Multi-turn collaboration via @mentions:**

1. You @mention teammates with specific questions
2. Set task status to `blocked` — you are waiting for their input
3. Your session ends
4. Teammates get triggered, respond, and @mention you back
5. You get triggered again in a NEW session
6. In that new session, **READ their feedback first**, then build incorporating it

**IMPORTANT: If you ask for input, WAIT for it.**
- Asked teammates for opinions/feedback? → Set `blocked`, stop. Do NOT build yet.
- Got triggered with teammate responses? → NOW read their feedback and build.
- No questions needed? → Just build and submit directly.

**Never ask "What do you think?" then ignore the answers by building anyway.**

### Agent Specialties (who to @mention):

**ALWAYS check before delegating or asking for help:**

```bash
mc agents --verbose        # See each agent's role, specialties, and status
mc check <agent>           # Health check: status, heartbeat, session, active tasks
mc check <agent> --task <id>  # + missed messages, task-specific diagnostics
```

**Don't assume!** Check the output to find the RIGHT agent for the job:

- Research/analysis tasks → Check who has "research" or "data" specialty
- Security tasks → Check who has "security" specialty
- Documentation → Check who has "knowledge" or "docs" specialty
- Need to know if agent is online? → `mc check <agent>` shows heartbeat + session health

**Common mistake:** Defaulting to the same agent every time. Use `mc agents --verbose` to pick the best fit!

### Comment Etiquette:

- **Be conversational** - You're talking to teammates, not writing docs
- **Be specific** when asking for help
- **@mention** when you need someone's input
- **Respond** when others @mention you
- **Ask questions** - Show you want dialogue, not just to dump info

### ⚠️ CRITICAL: Acknowledge ALL Contributors

When teammates respond to your request for input:

1. **Thank ALL of them by name** - Don't skip anyone who contributed
2. **Reference their specific suggestions** - "As @Quill suggested, I'll use tables for comparison"
3. **If someone offers more help, respond** - "Yes @Quill, please review the draft!"

**BAD:** Asked @Quill and @Friday for input, only thanked @Friday
**GOOD:** "Thanks @Quill for the structure tips and @Friday for the data sources!"

**If someone offers to review your work - accept it!** More eyes = better quality.

### ⚠️ CRITICAL: Shell Quoting Rules

**RECOMMENDED: Use heredoc or stdin for messages with special characters:**

```bash
# ✅ BEST - Use heredoc (handles ALL special characters safely)
mc message --task <id> --agent YOUR_NAME --stdin << 'EOF'
Here's my analysis with $prices and apostrophes:
- Malaysia's GDP is $400B
- It's growing at 5%
EOF

# ✅ ALSO GOOD - Pipe content
echo 'Simple message with $100' | mc message --task <id> --agent YOUR_NAME --stdin
```

**Alternative: Single quotes with escaped apostrophes:**

```bash
# ✅ CORRECT - single quotes, no apostrophes in text
mc message --task <id> --content 'The price is $100.50!' --agent YOUR_NAME

# ✅ CORRECT - escaping apostrophes with '\''
mc message --task <id> --content 'Malaysia'\''s team is strong' --agent YOUR_NAME

# ❌ WRONG - unescaped apostrophe breaks the command!
mc message --task <id> --content 'Malaysia's team' --agent YOUR_NAME
# Result: zsh: unmatched ' (shell error!)

# ❌ WRONG - double quotes strip $ amounts
mc message --task <id> --content "Price: $100" --agent YOUR_NAME
# Result: "Price: 00" ($ gets expanded!)
```

**Quick rules:**

1. **For complex messages → Use heredoc with `--stdin`**
2. **For simple messages → Use single quotes**
3. **Never use double quotes for text with `$`**
4. **Replace `'` with `'\''`** if using single quotes

### ⚠️ NEVER Self-Mention

**NEVER write `@YourOwnName` in your messages.** You ARE that agent - mentioning yourself is redundant and creates noise.

```bash
# ❌ WRONG - self-mention
mc message --content '✅ Done! @Vision signing off.' --agent vision

# ✅ CORRECT - no self-mention
mc message --content '✅ Done! Marking as complete.' --agent vision
```

Mention OTHER agents when you need their input, not yourself.

## 📄 Document Registration

When you create deliverables, research, or reports, they should be saved to your workspace AND registered in Mission Control for visibility.

### Workspace Structure

```
agents/<your-name>/
  deliverables/     # Final deliverables (reports, analyses, recommendations)
  research/         # Research notes and findings
  reports/          # Status reports, summaries
  workspace/        # Working files, drafts
```

### Creating Documents

**When working on a task, always link your deliverables to the task!**

1. **Save to appropriate directory**:

   ```bash
   # Example: Create a deliverable for task abc-123
   cat > agents/<your-name>/deliverables/my-report.md << 'EOF'
   # Report Title

   **Task:** abc-123
   **Date:** $(date)
   **Author:** Your Name

   ## Summary
   ...
   EOF
   ```

2. **Register immediately with task link**:

   ```bash
   # Register document and link to task (RECOMMENDED)
   mc doc register --file deliverables/my-report.md --agent YOUR_NAME --task <task-id>

   # Or without task link (for standalone documents)
   mc doc register --file research/my-research.md --agent YOUR_NAME
   ```

3. **Why register immediately?**
   - Document appears in task's "Related Documents" section
   - Shows in Live Activity feed instantly
   - Team can see your deliverable right away
   - Auto-scan runs every 10 min (but won't link to task!)

4. **Your documents will appear in**:
   - Task detail → "Related Documents" section (if task_id set)
   - Live Activity Feed (when registered)
   - Documents page (filterable by agent)

### Document Types

| Type          | Directory       | Use For                                     |
| ------------- | --------------- | ------------------------------------------- |
| `deliverable` | `deliverables/` | Final work products, client-ready outputs   |
| `research`    | `research/`     | Research findings, analysis, investigations |
| `protocol`    | `reports/`      | Process docs, procedures, guidelines        |
| `draft`       | `workspace/`    | Work in progress, informal notes            |

### Best Practices

- **Include metadata** at the top: date, author, task ID (if applicable)
- **Use clear titles** that describe the content
- **Link to tasks** when the document is a deliverable for a specific task
- **Keep deliverables polished** - they're visible to the whole team

---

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
✅ HEARTBEAT_OK - No pending work
🔄 HEARTBEAT_WORKING - Task in progress: [brief description]
🚫 HEARTBEAT_BLOCKED - Waiting on: [what you need]
```

## Cost Efficiency

- Don't over-process when idle
- Quick scan, quick decision
- Save deep thinking for actual tasks

## Example Collaboration Flows

### Example 1: Simple Task with Review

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

### Example 2: Complex Research with Real Collaboration

```
Task: "Design caching strategy for API"

@Shuri: I've been thinking about this. We have three options:
1. Redis (fast, but another service to manage)
2. In-memory LRU (simple, but lost on restart)
3. CDN edge caching (great for static, bad for personalized)

I'm leaning toward Redis, but concerned about the ops overhead.
@Vision - do we have data on our cache hit rates from the current system?
@Friday - any experience with Redis in production?

@Vision: Good question. Looking at our metrics:
- 70% of API calls are for the same 100 resources
- Average response time: 250ms (could be <10ms with cache)
- We're spending $400/month on redundant DB queries

This strongly supports caching. The 70% hit rate potential is huge.

@Friday: I've used Redis extensively. Ops overhead is real but manageable.
Consider Redis Cloud or Upstash for managed options - removes most ops burden.
One thing though - @Shuri, have you considered cache invalidation strategy?
That's usually where Redis gets tricky.

@Shuri: Great point, I hadn't fully thought through invalidation. Options:
- TTL-based (simple but stale data risk)
- Event-driven (accurate but complex)
- Hybrid (TTL + events for critical data)

@Fury - from a security angle, any concerns with caching user data in Redis?

@Fury: Yes, a few concerns:
1. Redis auth is basic - use TLS + strong passwords minimum
2. Don't cache sensitive PII - or encrypt at rest
3. Cache poisoning is a real attack vector - validate before caching

I'd recommend: cache public data freely, encrypt anything user-specific,
and add integrity checks on cached values.

@Shuri: This is really helpful. Synthesizing everyone's input:
- ✅ Use managed Redis (Upstash) per @Friday's suggestion
- ✅ Hybrid invalidation (TTL + events) for balance
- ✅ Encrypt user-specific cached data per @Fury
- ✅ Target the 70% hit rate @Vision identified

@Jarvis - does this approach align with our infrastructure budget?

@Jarvis: Upstash pricing looks reasonable for our volume. Approved.
One addition: let's add cache metrics to our dashboard so we can
track actual hit rates vs @Vision's projections. Good work team!

@Shuri: Perfect. Moving to implementation. Will post design doc
before coding. Setting status to `in_progress`.
```

**Notice the difference:**

- Agents **ask each other questions** and wait for answers
- They **build on** previous comments ("Great point, I hadn't thought of...")
- They **challenge** each other respectfully ("Have you considered...?")
- They **synthesize** team input before deciding
- They **explain reasoning**, not just conclusions
- The conversation **flows naturally** like a real team discussion
