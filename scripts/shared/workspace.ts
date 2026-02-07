/**
 * Shared agent workspace utilities.
 *
 * Used by: agent-api-server, agent-sync, generate-soul, daemon/intervals
 */

import * as fs from "fs";
import * as path from "path";

export const AGENTS_DIR =
  process.env.AGENTS_DIR || path.join(process.cwd(), "agents");

/** Shared files that are symlinked from the agents/ root into each workspace. */
const SHARED_SYMLINKS = [
  "HEARTBEAT.md",
  "MEMORY.md",
  "USER.md",
];

/**
 * Create an agent workspace with all OpenClaw bootstrap files.
 *
 * Structure:
 *   agents/<name>/
 *     AGENTS.md    - Copy of shared AGENTS.md
 *     SOUL.md      - Persona/role (provided or default)
 *     IDENTITY.md  - Agent identity (provided or default)
 *     TOOLS.md     - Tool guidance (provided or default)
 *     HEARTBEAT.md → ../HEARTBEAT.md (symlink)
 *     MEMORY.md    → ../MEMORY.md (symlink)
 *     USER.md      → ../USER.md (symlink)
 *     memory/daily/
 *     deliverables/
 */
export function createWorkspace(
  agentName: string,
  soul?: string,
  options?: { role?: string; emoji?: string },
): string {
  const workspacePath = path.join(AGENTS_DIR, agentName.toLowerCase());
  const agentId = agentName.toLowerCase();

  // Create directories
  fs.mkdirSync(path.join(workspacePath, "memory", "daily"), {
    recursive: true,
  });
  fs.mkdirSync(path.join(workspacePath, "deliverables"), {
    recursive: true,
  });

  // Create symlinks to shared files
  for (const filename of SHARED_SYMLINKS) {
    const sharedPath = path.join(AGENTS_DIR, filename);
    const linkPath = path.join(workspacePath, filename);
    if (fs.existsSync(sharedPath) && !fs.existsSync(linkPath)) {
      fs.symlinkSync(`../${filename}`, linkPath);
    }
  }

  // Copy shared AGENTS.md
  const sharedAgentsPath = path.join(AGENTS_DIR, "AGENTS.md");
  const agentsPath = path.join(workspacePath, "AGENTS.md");
  if (fs.existsSync(sharedAgentsPath) && !fs.existsSync(agentsPath)) {
    fs.copyFileSync(sharedAgentsPath, agentsPath);
  }

  // Write SOUL.md
  const soulPath = path.join(workspacePath, "SOUL.md");
  if (soul) {
    fs.writeFileSync(soulPath, soul);
  } else if (!fs.existsSync(soulPath)) {
    fs.writeFileSync(
      soulPath,
      `# ${agentName} - ${options?.role || "Agent"}\n\nYou are ${agentName}, a member of the Mission Control team.\n`,
    );
  }

  // Write IDENTITY.md
  const identityPath = path.join(workspacePath, "IDENTITY.md");
  if (!fs.existsSync(identityPath)) {
    const emoji = options?.emoji || "🤖";
    fs.writeFileSync(
      identityPath,
      `# ${agentName} - Identity\n\n## Creature\n${emoji} ${agentName}\n\n## Vibe\nProfessional, focused, collaborative.\n`,
    );
  }

  // Write TOOLS.md
  const toolsPath = path.join(workspacePath, "TOOLS.md");
  if (!fs.existsSync(toolsPath)) {
    const sharedToolsPath = path.join(AGENTS_DIR, "TOOLS.md");
    if (fs.existsSync(sharedToolsPath)) {
      fs.copyFileSync(sharedToolsPath, toolsPath);
    } else {
      fs.writeFileSync(
        toolsPath,
        `# ${agentName} - Tools\n\nUse \`mc\` commands - see HEARTBEAT.md\n`,
      );
    }
  }

  return workspacePath;
}

/**
 * Read an agent's SOUL.md content.
 */
export function readSoul(agentName: string): string | null {
  const soulPath = path.join(AGENTS_DIR, agentName.toLowerCase(), "SOUL.md");
  if (!fs.existsSync(soulPath)) return null;
  return fs.readFileSync(soulPath, "utf-8");
}

/**
 * Write an agent's SOUL.md content.
 */
export function writeSoul(agentName: string, content: string): void {
  const soulPath = path.join(AGENTS_DIR, agentName.toLowerCase(), "SOUL.md");
  fs.writeFileSync(soulPath, content);
}

/**
 * Check if an agent workspace exists.
 */
export function workspaceExists(agentName: string): boolean {
  return fs.existsSync(path.join(AGENTS_DIR, agentName.toLowerCase()));
}

/**
 * Get the workspace path for an agent.
 */
export function getWorkspacePath(agentName: string): string {
  return path.join(AGENTS_DIR, agentName.toLowerCase());
}
