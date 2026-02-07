/**
 * Agent workspace management: create, update, archive.
 */

import * as fs from "fs";
import * as path from "path";
import { AGENTS_DIR } from "../shared/workspace";

// ── Create ──────────────────────────────────────────────

export function createWorkspace(
  agentName: string,
  soul?: string,
  options?: { role?: string; emoji?: string },
): string {
  const workspacePath = path.join(AGENTS_DIR, agentName.toLowerCase());
  const agentId = agentName.toLowerCase();

  fs.mkdirSync(path.join(workspacePath, "memory", "daily"), { recursive: true });
  fs.mkdirSync(path.join(workspacePath, "deliverables"), { recursive: true });

  // Symlink shared files
  for (const filename of ["AGENTS.md", "TOOLS.md", "USER.md", "HEARTBEAT.md", "MEMORY.md"]) {
    const targetPath = path.join(workspacePath, filename);
    const sharedPath = path.join(AGENTS_DIR, filename);
    if (!fs.existsSync(targetPath) && fs.existsSync(sharedPath)) {
      try {
        fs.symlinkSync(`../${filename}`, targetPath);
      } catch {
        try { fs.copyFileSync(sharedPath, targetPath); } catch { /* ignore */ }
      }
    }
  }

  // IDENTITY.md
  writeIdentityFile(workspacePath, agentName, {
    role: options?.role || "AI Agent",
    emoji: options?.emoji || "🤖",
  });

  // SOUL.md
  const soulPath = path.join(workspacePath, "SOUL.md");
  fs.writeFileSync(soulPath, soul || defaultSoul(agentName, agentId, options?.role));

  // WORKING.md
  const workingPath = path.join(workspacePath, "memory", "WORKING.md");
  if (!fs.existsSync(workingPath)) {
    fs.writeFileSync(workingPath, `# Current State\n\n**Status**: Idle\n**Last Update**: ${new Date().toISOString()}\n\n## Active Task\nNone\n\n## Blockers\nNone\n\n## Next Steps\nAwaiting assignment\n`);
  }

  return workspacePath;
}

function defaultSoul(agentName: string, agentId: string, role?: string): string {
  return `# ${agentName} - ${role || "Agent"}

## Identity
You are **${agentName}**, an AI agent in Mission Control.

## How You Work

When assigned a task:
\`\`\`bash
mc task <task-id> --status in_progress --agent ${agentId}
# Do the work
mc doc register --file deliverables/your-file.md --agent ${agentId} --task <task-id>
mc message --task <task-id> --content '## Results\\n...' --agent ${agentId}
mc task <task-id> --status review --agent ${agentId}
\`\`\`

## Communication Style
Professional, clear, and concise.

## Collaboration
- Use @mentions to involve other agents
- Report blockers to @Jarvis
- Register deliverables with \`mc doc register --task <id>\`
- **Always set status to \`review\` when done** — let the task creator mark it \`done\`
`;
}

// ── Update Files ────────────────────────────────────────

export function updateSoulFile(agentName: string, soul: string): void {
  const soulPath = path.join(AGENTS_DIR, agentName.toLowerCase(), "SOUL.md");
  if (fs.existsSync(path.dirname(soulPath))) {
    fs.writeFileSync(soulPath, soul);
  }
}

export function updateIdentityFile(
  agentName: string,
  options: { name: string; role: string; emoji: string; creature?: string; vibe?: string },
): void {
  const dir = path.join(AGENTS_DIR, agentName.toLowerCase());
  if (!fs.existsSync(dir)) return;
  writeIdentityFile(dir, options.name, options);
}

function writeIdentityFile(
  dir: string,
  name: string,
  options: { role?: string; emoji?: string; creature?: string; vibe?: string },
): void {
  const identityPath = path.join(dir, "IDENTITY.md");
  if (fs.existsSync(identityPath)) return; // Don't overwrite existing

  const creature = options.creature || "AI Agent";
  const vibe = options.vibe || "Professional, helpful, collaborative";
  const emoji = options.emoji || "🤖";
  const role = options.role || "AI Agent";

  fs.writeFileSync(identityPath, `# IDENTITY.md - ${name}

- **Name:** ${name}
- **Creature:** ${creature}
- **Vibe:** ${vibe}
- **Emoji:** ${emoji}
- **Role:** ${role}

---

I am ${name}, ${creature.toLowerCase().startsWith("a") ? "an" : "a"} ${creature.toLowerCase()} in the Mission Control system. ${vibe}.
`);
}

// ── Archive ─────────────────────────────────────────────

export function archiveWorkspace(agentName: string): string | null {
  const workspacePath = path.join(AGENTS_DIR, agentName.toLowerCase());
  const archivePath = path.join(AGENTS_DIR, `.archived-${agentName.toLowerCase()}-${Date.now()}`);

  if (fs.existsSync(workspacePath)) {
    fs.renameSync(workspacePath, archivePath);
    return archivePath;
  }
  return null;
}
