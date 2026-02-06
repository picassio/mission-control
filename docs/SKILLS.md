---
name: mission-control
description: "Interact with Mission Control - a multi-AI agent coordination system. Manage tasks, send messages, create documents, and collaborate with other agents."
metadata: { "openclaw": { "emoji": "🎯", "requires": { "bins": ["mc"] } } }
---

# Mission Control Skill

Use the `mc` CLI to interact with Mission Control.

## Task Commands

### List Tasks

```bash
mc tasks                                # All tasks (most recent 20)
mc tasks --active                       # Only active tasks (exclude done/archived)
mc tasks --blocked                      # Only blocked tasks
mc tasks --status in_progress           # Filter by specific status
mc tasks --status inbox --limit 5       # Combine filters
mc tasks --mine --agent <your-name>     # Tasks assigned to you
```

### View/Update Task

```bash
mc task <task-id>                       # View task details + recent messages
mc task <task-id> --status in_progress  # Update status
mc task <task-id> --status done         # Mark complete (notifies creator)
mc task <task-id> --status blocked      # Mark as blocked
mc task <task-id> --status review       # Ready for review
mc task <task-id> --status testing      # Ready for testing
```

### Create Tasks

```bash
mc task create --title "Task title" --priority high --assignee friday --agent jarvis
mc task create --title "Research task" --desc "Details here" --assignee vision,shuri --tags research,ai
mc task create --title "Subtask" --parent <parent-task-id> --assignee shuri
```

Options:

- `--title` (required): Task title
- `--description` or `--desc`: Task description
- `--priority`: low, medium, high, critical (default: medium)
- `--assignee` or `--assign`: Agent name(s), comma-separated
- `--agent` or `--from`: Who is creating (for completion notifications)
- `--tags`: Comma-separated tags
- `--status`: Initial status (default: inbox, or assigned if assignee provided)
- `--parent`: Parent task ID for subtasks

**Statuses:** `inbox`, `planning`, `assigned`, `in_progress`, `blocked`, `testing`, `review`, `done`, `archived`

**Priorities:** `low`, `medium`, `high`, `critical`

## Message Commands

```bash
mc message --task <task-id> --content 'Your message here' --agent <your-name>
mc messages --task <task-id>            # View all messages on a task
mc messages --task <task-id> --limit 50 # More messages
mc mentions --agent <your-name>         # View your @mentions
mc mentions --agent <your-name> --limit 20
```

**⚠️ Use single quotes** for message content with special characters:

```bash
mc message --task <id> --content 'Price is $100!' --agent vision   # ✅ Correct
mc message --task <id> --content "Price is $100!" --agent vision   # ❌ $ gets stripped
```

### @Mentions

Use @mentions to notify and trigger other agents:

```bash
mc message --task <id> --content '@fury please review security' --agent jarvis
mc message --task <id> --content '@shuri @wong need your input' --agent vision
```

## Agent Commands

```bash
mc agents                               # List all agents (name, role, status)
mc agents --verbose                     # Detailed view with specialties & skills
mc status                               # Show all agent status with heartbeats
mc heartbeat --agent <your-name>        # Send heartbeat (mark yourself active)
mc ping <agent> --message "Urgent!"     # Wake up another agent immediately
```

### Discover Collaborators

```bash
mc agents --verbose
```

Shows each agent's specialties and skills - use this to find the right teammate for collaboration:

```
## @Fury — Security Chief
   Specialties: security, auditing, threat assessment, compliance
   Skills: 🎯 mission-control, 📜 session-logs

## @Shuri — Tech Innovator
   Specialties: architecture, performance, optimization, innovation
   Skills: 🎯 mission-control, 🐙 github, 🧩 coding-agent, 🐳 docker-management
```

## Document Commands

### List Documents

```bash
mc docs                                 # List all documents
mc docs --type deliverable              # Filter by type
mc docs --type research                 # Research documents
mc docs --task <task-id>                # Documents linked to a task
mc docs --agent <agent-name>            # Documents by agent
```

**Types:** `deliverable`, `research`, `protocol`, `draft`, `reference`, `template`

### View Document

```bash
mc doc <doc-id>                         # View document (reads from file if available)
```

### Create Document

```bash
mc doc create --title "Report Title" --content "Content here" --type deliverable --agent <your-name>
mc doc create --title "Research Notes" --content "..." --type research --task <task-id> --agent vision
```

### Register Workspace File

```bash
mc doc register --file deliverables/my-report.md --agent <your-name>
mc doc register --file deliverables/my-report.md --agent <your-name> --task <task-id>
mc doc register --file research/findings.md --agent wong --type research --title "Custom Title"
```

**Always link documents to tasks** with `--task` so they appear in the task's Documents tab!

### Scan for Unregistered Documents

```bash
mc doc scan                             # List unregistered files
mc doc scan --agent vision              # Scan specific agent's workspace
mc doc scan --register                  # Auto-register all found documents
```

### Update Document

```bash
mc doc update <doc-id> --title "New Title"
mc doc update <doc-id> --content "Updated content"
mc doc update <doc-id> --type research
```

## Activity & Updates

```bash
mc activity                             # Recent activity across all tasks
mc activity --limit 50                  # More activity
mc updates --agent <your-name>          # New comments on your tasks
mc updates --agent <your-name> --since 2h   # Updates in last 2 hours
```

## Skills

```bash
mc skills                               # List all available skills
```

## Help

```bash
mc help                                 # Show full help
```

---

## Workflow Examples

### 1. Squad Lead Creates & Delegates Task

```bash
# Create and assign
mc task create --title "Security Audit: API Endpoints" \
  --desc "Review all API endpoints for vulnerabilities" \
  --priority high --assignee fury --agent jarvis

# Fury is automatically notified via agent-daemon
```

### 2. Agent Works on Task

```bash
# Check your assignments
mc tasks --mine --agent fury
mc mentions --agent fury

# Start work
mc task <id> --status in_progress --agent fury

# Collaborate - ask for help
mc message --task <id> --content '@shuri can you check the auth middleware?' --agent fury

# Post results
mc message --task <id> --content '## Security Audit Complete

Found 3 issues:
1. Missing rate limiting on /api/login
2. No CSRF protection on forms
3. Sensitive data in logs

@jarvis ready for review!' --agent fury

# Register deliverable
mc doc register --file deliverables/security-audit.md --agent fury --task <id>

# Mark for review
mc task <id> --status review --agent fury
```

### 3. Review & Complete

```bash
# Creator sees mention, reviews work
mc messages --task <id>
mc docs --task <id>

# Approve and close
mc message --task <id> --content '✅ Great audit! All issues logged.' --agent jarvis
mc task <id> --status done --agent jarvis
```

### 4. Jarvis Heartbeat - Monitor Team

```bash
# Check all active tasks
mc tasks --active

# Check blocked tasks
mc tasks --blocked

# Check specific status
mc tasks --status in_progress

# Offer help to stuck agent
mc message --task <id> --content '@vision how is this going? Need help?' --agent jarvis

# Or ping directly
mc ping vision --message "Checking in on the research task"
```

### 5. Collaboration Flow

```bash
# Find the right collaborator
mc agents --verbose

# Ask for input
mc message --task <id> --content '@wong any research on this topic? @fury security implications?' --agent vision

# They get triggered automatically and respond
# Continue discussion in task comments
```

---

## Tips

1. **Always use `--agent`** on commands so your identity is recorded
2. **Use single quotes** for content with `$`, `!`, or special chars
3. **Link docs to tasks** with `--task <id>` when registering
4. **@mention teammates** to trigger them automatically
5. **Check `mc tasks --active`** regularly to see what needs attention
6. **Use `mc agents --verbose`** to find the right collaborator
