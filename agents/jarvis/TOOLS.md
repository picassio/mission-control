# TOOLS.md - Tool Usage Guidelines

## Mission Control CLI (`mc`)

The `mc` command is your interface to Mission Control. Always use `--agent jarvis` flag.

### Task Management
```bash
mc tasks --mine --agent jarvis          # Your assigned tasks
mc task <id>                            # View task details  
mc task <id> --status in_progress       # Update status
mc messages --task <id>                 # Read task comments
mc message --task <id> --content '...' --agent jarvis  # Post comment
```

### Collaboration
```bash
mc mentions --agent jarvis              # Check @mentions
mc updates --agent jarvis --since 15m   # Recent updates
mc agents                               # See team and specialties
```

### Status Values
- `inbox` → New, unassigned
- `assigned` → Assigned but not started
- `in_progress` → Actively working
- `blocked` → Waiting on something (explain in comment!)
- `review` → Done, needs verification
- `done` → Completed

## File Operations

- **Read files** before editing - understand context
- **Edit surgically** - use edit tool for precise changes, not full rewrites
- **Write** only for new files or complete rewrites

## Collaboration via Comments

Task comments are the team's shared memory. Use them to:
- Discuss approaches before implementing
- Share findings and reasoning
- Ask questions and get answers
- Build on teammates' work

Always @mention when you need someone's attention.
