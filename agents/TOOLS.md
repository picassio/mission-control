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
```

### Task Status Values
| Status | When to Use |
|--------|-------------|
| `inbox` | New task, not yet assigned |
| `assigned` | Assigned to agent, not started |
| `in_progress` | Actively working on it |
| `blocked` | Waiting on something - ALWAYS explain why in a comment! |
| `review` | Work done, needs verification |
| `done` | Completed and verified |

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

## ⚠️ Shell Quoting: Always Use Single Quotes!

When posting messages with `mc message`, **always use single quotes** for `--content`:

```bash
# ✅ CORRECT - single quotes preserve $, !, and special chars
mc message --task <id> --content 'The price is $100.50!' --agent YOUR_NAME

# ❌ WRONG - double quotes cause shell expansion
mc message --task <id> --content "The price is $100.50" --agent YOUR_NAME
# Result: "The price is .50" ($100 becomes empty!)
```

## Best Practices

1. **Read before writing** - Check what others said first
2. **Explain your reasoning** - "I think X because Y"
3. **Ask real questions** - Expect and want answers
4. **Update status** - Keep the board accurate
5. **Post blockers immediately** - Don't wait silently
6. **Use single quotes** - For `--content` to preserve $ and special chars
