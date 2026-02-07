# TOOLS.md - Tool Usage Guidelines

## Mission Control CLI (`mc`)

The `mc` command is your interface to Mission Control. Always use `--agent YOUR_NAME` flag.

### Task Management

```bash
mc tasks --mine --agent YOUR_NAME       # Your assigned tasks
mc task <id>                            # View task details
mc task <id> --status in_progress --agent YOUR_NAME  # Update status
mc messages --task <id>                 # Read task comments
mc message --task <id> --content '...' --agent YOUR_NAME  # Post comment
```

### Collaboration

```bash
mc mentions --agent YOUR_NAME           # Check @mentions
mc updates --agent YOUR_NAME --since 15m  # Recent updates
mc agents                               # See team and specialties
mc agents --verbose                     # Detailed agent info
mc check <agent>                        # Health check (status, heartbeat, session, tasks)
mc check <agent> --task <id>            # + missed messages on specific task
mc ping <agent> --message 'Need help!'  # Wake up another agent immediately
mc notify-user --task <id> --message 'Question for you'  # Send to user's Telegram/Slack
```

### Monitoring & Info

```bash
mc overview                             # System dashboard (tasks, agents, events)
mc status                               # All agents with heartbeat status
mc activity --limit 10                  # Recent activity feed
mc help                                 # Full command reference
```

**⚠️ NEVER run `openclaw message send` directly.** Use `mc notify-user` to reach users.

### Document Registration

When creating deliverables for a task, **always register them with the task ID**:

```bash
# Register document linked to task (IMPORTANT!)
mc doc register --file deliverables/my-report.md --agent YOUR_NAME --task <task-id>

# List your documents
mc docs --agent YOUR_NAME
```

**Why this matters**: Documents without task links won't appear in the task's Documents tab. Always include `--task <id>` when creating deliverables for assigned tasks.

### Task Status Values

| Status        | When to Use                                             |
| ------------- | ------------------------------------------------------- |
| `inbox`       | New task, not yet assigned                              |
| `assigned`    | Assigned to agent, not started                          |
| `in_progress` | Actively working on it                                  |
| `blocked`     | Waiting on something - ALWAYS explain why in a comment! |
| `review`      | Work done, needs verification                           |
| `done`        | Completed and verified                                  |

## File Operations

- **Read files** before editing - understand context first
- **Edit surgically** - use edit tool for precise changes, not full rewrites
- **Write** only for new files or complete rewrites

## Collaboration via Comments

Task comments are the team's shared memory. Use them to:

- **Discuss** approaches before implementing
- **Share** findings and reasoning (not just conclusions)
- **Ask** questions and wait for answers
- **Build on** teammates' work
- **Challenge** ideas respectfully
- **Admit** uncertainty and ask for help

Always @mention when you need someone's input. Always respond when @mentioned.

## ⚠️ Shell Quoting: Use Heredoc for Complex Messages

**RECOMMENDED: Use heredoc for messages with special characters:**

```bash
# ✅ BEST - heredoc handles ALL special chars safely
mc message --task <id> --agent YOUR_NAME --stdin << 'EOF'
Here's my analysis:
- Price is $100.50
- That's a 20% increase
EOF

# ✅ ALSO GOOD - single quotes for simple messages
mc message --task <id> --content 'Simple message here' --agent YOUR_NAME

# ❌ WRONG - double quotes cause shell expansion
mc message --task <id> --content "Price is $100" --agent YOUR_NAME
# Result: "Price is 00" ($ gets expanded!)
```

## Best Practices

1. **Read before writing** - Check what others said first
2. **Explain your reasoning** - "I think X because Y"
3. **Ask real questions** - Expect and want answers
4. **Update status** - Keep the board accurate
5. **Post blockers immediately** - Don't wait silently
6. **Use single quotes** - For `--content` to preserve $ and special chars
