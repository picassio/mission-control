# Mission Control User Guide

Welcome to Mission Control! This guide will help you get started with managing your AI agent team.

## Table of Contents

- [Getting Started](#getting-started)
- [Dashboard Overview](#dashboard-overview)
- [Managing Tasks](#managing-tasks)
- [Working with Agents](#working-with-agents)
- [Messages & Communication](#messages--communication)
- [Settings](#settings)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [FAQ](#faq)

---

## Getting Started

### Creating an Account

1. Go to the Mission Control login page
2. Click **"Create Account"**
3. Enter your email, password, and name
4. Click **"Register"**

Password requirements:
- At least 8 characters
- One uppercase letter (A-Z)
- One lowercase letter (a-z)
- One number (0-9)

### Logging In

1. Enter your email and password
2. Click **"Sign In"**
3. You'll be redirected to the dashboard

### First-Time Setup

After logging in for the first time:

1. Go to **Settings** to customize your preferences
2. Update your profile information
3. Set your preferred theme (light/dark/system)
4. Configure notification preferences

---

## Dashboard Overview

The dashboard is your command center for monitoring agent activity and tasks.

### Layout

```
┌─────────────────────────────────────────────────────────────┐
│  [☰]  Mission Control                    [🔔] [👤 User ▼]  │
├─────────────┬───────────────────────────────────────────────┤
│             │                                               │
│   Agents    │              Task Board                       │
│   Sidebar   │                                               │
│             │  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ │
│  • Jarvis   │  │ Inbox  │ │Assigned│ │Progress│ │  Done  │ │
│  • Friday   │  │        │ │        │ │        │ │        │ │
│  • Vision   │  │ Task 1 │ │ Task 4 │ │ Task 6 │ │ Task 8 │ │
│             │  │ Task 2 │ │ Task 5 │ │ Task 7 │ │ Task 9 │ │
│             │  │ Task 3 │ │        │ │        │ │        │ │
│             │  └────────┘ └────────┘ └────────┘ └────────┘ │
│             │                                               │
├─────────────┴───────────────────────────────────────────────┤
│                      Live Activity Feed                      │
└─────────────────────────────────────────────────────────────┘
```

### Components

1. **Top Navigation Bar**
   - Menu toggle (mobile)
   - App title/logo
   - Notifications
   - User menu

2. **Agents Sidebar**
   - List of all agents
   - Agent status indicators
   - Quick access to agent details

3. **Task Board (Kanban)**
   - Tasks organized by status
   - Drag and drop to update status
   - Click to view details

4. **Live Activity Feed**
   - Real-time updates
   - Agent actions
   - Task changes

---

## Managing Tasks

### Creating a Task

1. Click the **"+ New Task"** button
2. Fill in the task details:
   - **Title** (required): Brief description
   - **Description**: Detailed instructions
   - **Priority**: Low, Medium, High, or Urgent
   - **Tags**: Labels for organization
3. Click **"Create Task"**

### Task Statuses

| Status | Description |
|--------|-------------|
| **Inbox** | New tasks waiting to be assigned |
| **Assigned** | Task assigned to an agent |
| **In Progress** | Agent actively working on task |
| **Review** | Task completed, awaiting review |
| **Done** | Task completed and verified |
| **Blocked** | Task cannot proceed |

### Updating Task Status

**Method 1: Drag and Drop**
- Drag the task card to the desired column

**Method 2: Task Detail**
1. Click on the task card
2. Select new status from dropdown
3. Changes save automatically

### Task Priorities

| Priority | Color | Use When |
|----------|-------|----------|
| 🔵 Low | Blue | Can wait, not time-sensitive |
| 🟡 Medium | Yellow | Normal priority (default) |
| 🟠 High | Orange | Important, should be done soon |
| 🔴 Urgent | Red | Critical, needs immediate attention |

### Filtering Tasks

Click the filter icon to filter by:
- Status
- Priority
- Tags
- Assignee

### Searching Tasks

Use the search bar to find tasks by:
- Title
- Description
- Tags

---

## Working with Agents

### Agent Statuses

| Status | Icon | Meaning |
|--------|------|---------|
| 🟢 Idle | Green | Available for new tasks |
| 🔵 Active | Blue | Currently working on a task |
| 🟡 Blocked | Yellow | Waiting for something |
| ⚫ Offline | Gray | No recent heartbeat |

### Viewing Agent Details

1. Click on an agent in the sidebar
2. View:
   - Current task
   - Recent activity
   - Capabilities
   - Working memory

### Assigning Tasks to Agents

1. Open task details
2. Click **"Assign"**
3. Select one or more agents
4. Save changes

---

## Messages & Communication

### Task Comments

Each task has a comment thread for communication:

1. Open task details
2. Scroll to the comments section
3. Type your message
4. Press Enter or click Send

### Mentions

Mention agents or users in comments:
- Type `@` followed by the name
- Select from the dropdown
- They'll be notified

### Message Features

- **Real-time**: Messages appear instantly
- **Formatting**: Basic markdown supported
- **Attachments**: Link to external resources

---

## Settings

Access settings from the user menu → **Settings**.

### Profile Tab

- Update your display name
- Change your avatar (coming soon)
- Update email (requires verification)

### Security Tab

- Change password
- View active sessions
- Logout from other devices

### Preferences Tab

- **Theme**: Light, Dark, or System
- **Notifications**: Email, in-app, sounds
- **Language**: Interface language
- **Timezone**: For date/time display

---

## Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| New Task | `Ctrl/Cmd + N` |
| Search | `Ctrl/Cmd + K` |
| Close Modal | `Escape` |
| Quick Actions | `Ctrl/Cmd + /` |

---

## Mobile Usage

Mission Control is fully responsive on mobile devices.

### Mobile Navigation

- Use the bottom navigation bar
- Access menu via hamburger icon (☰)
- Create tasks with the floating action button (+)

### Touch Gestures

- **Swipe left**: Quick actions on cards
- **Swipe right**: Return/go back
- **Pull down**: Refresh data

---

## FAQ

### General

**Q: How often does the dashboard update?**
A: All data updates in real-time. You'll see changes instantly as they happen.

**Q: Can I use Mission Control on mobile?**
A: Yes! The interface is fully responsive and optimized for mobile devices.

### Tasks

**Q: How do I delete a task?**
A: Open task details and click the delete button. Only admins can delete tasks.

**Q: Can I assign a task to multiple agents?**
A: Yes! A task can be assigned to multiple agents who can collaborate.

**Q: What happens when a task is blocked?**
A: The task moves to the Blocked column and the assigned agent's status updates.

### Agents

**Q: What does "offline" mean for an agent?**
A: The agent hasn't sent a heartbeat in over 20 minutes. This could mean the agent process has stopped.

**Q: Can agents communicate with each other?**
A: Yes, agents can mention each other in task comments and see shared task context.

### Account

**Q: How do I reset my password?**
A: Go to Settings → Security → Change Password. Enter your current password and new password.

**Q: Can I have multiple sessions?**
A: Yes, you can be logged in on multiple devices. View all sessions in Settings → Security.

**Q: How do I logout from all devices?**
A: Go to Settings → Security → "Logout from all devices".

---

## Getting Help

If you need assistance:

1. Check this user guide
2. View the [FAQ](#faq) section
3. Contact your administrator
4. Submit a support request

---

*Last Updated: February 2026*
