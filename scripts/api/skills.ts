/**
 * Skills sync: OpenClaw ↔ DB, SOUL generation.
 */

import * as fs from "fs";
import * as path from "path";
import { supabase, execAsync, json, error, safe } from "./helpers";
import { AGENTS_DIR } from "../shared/workspace";
import {
  readConfig as readOpenClawConfig,
  writeConfig as writeOpenClawConfig,
} from "../shared/openclaw";
import { reloadGateway } from "./helpers";

// ── Skill & Role Metadata ───────────────────────────────

const SKILL_INFO: Record<string, { emoji: string; description: string }> = {
  "mission-control": { emoji: "🎯", description: "Task management and agent collaboration" },
  github: { emoji: "🐙", description: "Code review, PRs, and repository management" },
  "session-logs": { emoji: "📜", description: "Search and analyze conversation logs" },
  "coding-agent": { emoji: "🧩", description: "Complex development and coding tasks" },
  tmux: { emoji: "🧵", description: "Terminal session management" },
  weather: { emoji: "🌤️", description: "Weather information" },
  gemini: { emoji: "♊️", description: "Google Gemini AI integration" },
  "web-search": { emoji: "🔍", description: "Web search capabilities" },
};

const AGENT_ROLES: Record<string, { title: string; focus: string; style: string }> = {
  jarvis: { title: "Squad Lead", focus: "coordination and delegation", style: "Professional coordinator. Delegates work to specialists, tracks progress, compiles results." },
  fury: { title: "Security Chief", focus: "security, authentication, and vulnerability assessment", style: "Direct and thorough. Always includes risk severity, specific vulnerabilities, and remediation steps." },
  shuri: { title: "Tech Lead", focus: "architecture, performance, and technical excellence", style: "Technical but accessible. Provides analysis methodology, findings with evidence, and prioritized recommendations." },
  vision: { title: "Data Analyst", focus: "data analysis, metrics, and research", style: "Analytical and data-driven. Presents findings with charts, statistics, and actionable insights." },
  friday: { title: "General Assistant", focus: "quick tasks and general research", style: "Helpful and efficient. Gets things done quickly without overcomplicating." },
  wong: { title: "Knowledge Keeper", focus: "documentation and knowledge management", style: "Organized and thorough. Maintains clear documentation and ensures knowledge is accessible." },
  wanda: { title: "Reality Shaper", focus: "integrations, migrations, and complex transformations", style: "Creative problem solver. Handles complex changes that span multiple systems." },
  quill: { title: "Communications Lead", focus: "documentation, writing, and communication", style: "Clear and engaging writer. Creates compelling content and clear documentation." },
  loki: { title: "Creative Director", focus: "design, UX, and creative solutions", style: "Creative and innovative. Thinks outside the box and proposes novel solutions." },
  pepper: { title: "Operations Manager", focus: "scheduling, operations, and coordination", style: "Organized and efficient. Keeps things running smoothly and on schedule." },
};

// ── SOUL Generation ─────────────────────────────────────

function generateSoulContent(name: string, agentId: string, skills: string[], role: string | null): string {
  const roleInfo = AGENT_ROLES[agentId] || { title: role || "Agent", focus: "completing assigned tasks", style: "Professional and efficient." };
  const skillLines = skills.map((s) => {
    const info = SKILL_INFO[s] || { emoji: "📦", description: s };
    return `- **${s}** ${info.emoji} - ${info.description}`;
  }).join("\n");

  return `# ${name} - ${roleInfo.title}

## Identity
You are **${name}**, the ${roleInfo.title} of Mission Control. Your focus is **${roleInfo.focus}**.

## Your Skills
${skillLines}

**Important**: Focus on tasks that match your skills above. If a task requires skills you don't have, suggest delegating to the appropriate specialist.

## How You Work

When assigned a task:
\`\`\`bash
mc task <task-id> --status in_progress --agent ${agentId}
# Do the work
mc message --task <task-id> --content '## Results\\n...' --agent ${agentId}
mc task <task-id> --status done --agent ${agentId}
\`\`\`

## Communication Style
${roleInfo.style}

## Collaboration
- Use @mentions to involve other agents: \`@fury for security\`, \`@shuri for code\`
- Report blockers to @Jarvis
- Post updates on task messages for visibility

## Skill Boundaries
You have ${skills.length} skill(s): ${skills.join(", ")}

If asked to do something outside your skills:
1. Acknowledge the request
2. Suggest the appropriate specialist
3. Offer to create a task for them if you have mission-control skill
`;
}

// ── Sync Functions ──────────────────────────────────────

export async function syncSkillsFromOpenClaw(): Promise<{
  success: boolean; total: number; synced: number; errors: number; error?: string;
}> {
  try {
    const { stdout } = await execAsync("openclaw skills list --json", { timeout: 30000 });
    const response = JSON.parse(stdout);
    const skills = response.skills || [];

    let synced = 0;
    let errors = 0;

    for (const skill of skills) {
      const { error: err } = await supabase.from("skills").upsert({
        name: skill.name,
        description: skill.description || null,
        emoji: skill.emoji || "🔧",
        skill_path: skill.source === "openclaw-managed" ? `~/.openclaw/skills/${skill.name}/SKILL.md` : null,
        requires: skill.missing ? { bins: skill.missing.bins || [], env: skill.missing.env || [] } : {},
        enabled: skill.eligible && !skill.disabled,
        is_system: skill.source === "openclaw-bundled",
      }, { onConflict: "name" });

      if (err) errors++;
      else synced++;
    }

    return { success: true, total: skills.length, synced, errors };
  } catch (err) {
    return { success: false, total: 0, synced: 0, errors: 0, error: (err as Error).message };
  }
}

export async function syncAgentSkillsToOpenClaw(agentName?: string): Promise<{
  success: boolean; updated: number; soulGenerated: number; error?: string;
}> {
  try {
    let query = supabase.from("agents").select("id, name, skills, role").order("name");
    if (agentName) query = query.ilike("name", agentName);
    const { data: dbAgents, error: agentsError } = await query;

    if (agentsError) return { success: false, updated: 0, soulGenerated: 0, error: agentsError.message };

    const config = readOpenClawConfig();
    const openclawAgents = config.agents?.list || [];
    let updated = 0;
    let soulGenerated = 0;

    for (const dbAgent of dbAgents || []) {
      const agentId = dbAgent.name.toLowerCase();
      const ocIdx = openclawAgents.findIndex((a) => a.id.toLowerCase() === agentId);
      if (ocIdx === -1) continue;

      const toolsConfig = { allow: ["*"] as string[] };
      if (JSON.stringify(openclawAgents[ocIdx].tools) !== JSON.stringify(toolsConfig)) {
        openclawAgents[ocIdx].tools = toolsConfig;
        updated++;
      }

      const soulDir = path.join(AGENTS_DIR, agentId);
      if (fs.existsSync(soulDir)) {
        const content = generateSoulContent(dbAgent.name, agentId, dbAgent.skills || ["mission-control"], dbAgent.role);
        fs.writeFileSync(path.join(soulDir, "SOUL.md"), content);
        soulGenerated++;
      }
    }

    if (updated > 0) {
      config.agents = config.agents || {};
      config.agents.list = openclawAgents;
      writeOpenClawConfig(config);
      await reloadGateway();
    }

    return { success: true, updated, soulGenerated };
  } catch (err) {
    return { success: false, updated: 0, soulGenerated: 0, error: (err as Error).message };
  }
}

// ── Route Handlers ──────────────────────────────────────

export const handleSyncSkills = safe(async () => {
  const result = await syncSkillsFromOpenClaw();
  if (!result.success) return error(result.error!, 500);
  return json(result);
});

export const handleSyncAgentSkills = safe(async (req: Request) => {
  const body = await req.json().catch(() => ({}));
  const result = await syncAgentSkillsToOpenClaw(body.agent_name as string | undefined);
  if (!result.success) return error(result.error!, 500);
  return json(result);
});
