# Skills System

## Overview

Skills are capabilities that agents can use. The system has two layers:

### 1. OpenClaw Skills (System-wide)

OpenClaw provides skills that are available to all agents:
- `mission-control` - Interact with MC tasks, messages, documents
- `github` - GitHub CLI operations
- `tmux` - Terminal multiplexer control
- `coding-agent` - Code execution
- etc.

Run `openclaw skills list` to see all available skills.

### 2. Mission Control Agent Skills (Per-agent)

Each agent in Mission Control has a `skills` array that indicates:
- Which skills the agent is **trained/configured** to use effectively
- What capabilities to show in the UI (`mc agents`)
- What an agent should be asked to do

This is stored in the `agents.skills` column (TEXT[]).

## Skill Assignment

### Default Skills
All agents get `mission-control` by default (required for collaboration).

### Assigning Skills to Agents

Via Admin UI:
1. Go to Admin → Agents
2. Click "Skills" on an agent
3. Toggle skills on/off

Via API:
```typescript
await supabase
  .from('agents')
  .update({ skills: ['mission-control', 'github', 'coding-agent'] })
  .eq('name', 'Shuri');
```

Via CLI (future):
```bash
mc agent shuri --add-skill github
mc agent shuri --remove-skill tmux
```

## How Agents Know Their Skills

1. Agent runs `mc agents --verbose` to see their own skills
2. Or checks their profile: `mc agent <name>`
3. Skills inform what they can offer to help with

## Skill Discovery for Collaboration

When an agent needs help, they can:

1. **List all agents with skills:**
   ```bash
   mc agents --verbose
   ```

2. **List all available skills:**
   ```bash
   mc skills
   ```

3. **Find who has a specific skill:**
   ```bash
   mc agents | grep "github"
   ```

4. **Ask in task comments:**
   ```
   "Who has the github skill? I need help with a PR."
   ```

## Syncing Skills

### From OpenClaw → DB
```bash
bun run scripts/sync-openclaw-skills.ts
```
This syncs the skill catalog (names, descriptions, emojis).

### Assigning to Agents
Skills are assigned to agents via:
- Admin UI (Agents → Skills modal)
- Direct DB update
- Future: `mc agent <name> --skills` command

## Best Practices

1. **Assign skills based on agent specialty**
   - Shuri (Tech Innovator) → coding-agent, github, docker
   - Quill (Communications) → documentation skills
   - Fury (Security) → security scanning skills

2. **Don't over-assign**
   - Agents should have skills they actually use well
   - Too many skills = unclear responsibilities

3. **Update skills as agents learn**
   - When an agent masters a new capability, add the skill
   - Document in their SOUL.md what they can do with it

## Future Enhancements

- [ ] Per-agent skill configuration in OpenClaw
- [ ] Skill proficiency levels (novice → expert)
- [ ] Automatic skill detection based on usage
- [ ] Skill-based task routing
