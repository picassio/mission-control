#!/usr/bin/env bun
/**
 * Generate SOUL.md for an agent based on their database skills
 *
 * This is called when skills are updated in the UI to regenerate
 * the agent's SOUL.md with their current skill set.
 *
 * Usage:
 *   bun run scripts/generate-soul.ts <agent-name>
 *   bun run scripts/generate-soul.ts fury
 *   bun run scripts/generate-soul.ts --all
 */

import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const AGENTS_DIR = path.join(process.cwd(), "agents");

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Skill descriptions for documentation
const SKILL_INFO: Record<string, { emoji: string; description: string }> = {
  "mission-control": {
    emoji: "🎯",
    description: "Task management and agent collaboration",
  },
  github: {
    emoji: "🐙",
    description: "Code review, PRs, and repository management",
  },
  "session-logs": {
    emoji: "📜",
    description: "Search and analyze conversation logs",
  },
  "coding-agent": {
    emoji: "🧩",
    description: "Complex development and coding tasks",
  },
  tmux: { emoji: "🧵", description: "Terminal session management" },
  weather: { emoji: "🌤️", description: "Weather information" },
  gemini: { emoji: "♊️", description: "Google Gemini AI integration" },
  "web-search": { emoji: "🔍", description: "Web search capabilities" },
};

// Agent role templates
const AGENT_ROLES: Record<
  string,
  { title: string; focus: string; style: string }
> = {
  jarvis: {
    title: "Squad Lead",
    focus: "coordination and delegation",
    style:
      "Professional coordinator. Delegates work to specialists, tracks progress, compiles results.",
  },
  fury: {
    title: "Security Chief",
    focus: "security, authentication, and vulnerability assessment",
    style:
      "Direct and thorough. Always includes risk severity, specific vulnerabilities, and remediation steps.",
  },
  shuri: {
    title: "Tech Lead",
    focus: "architecture, performance, and technical excellence",
    style:
      "Technical but accessible. Provides analysis methodology, findings with evidence, and prioritized recommendations.",
  },
  vision: {
    title: "Data Analyst",
    focus: "data analysis, metrics, and research",
    style:
      "Analytical and data-driven. Presents findings with charts, statistics, and actionable insights.",
  },
  friday: {
    title: "General Assistant",
    focus: "quick tasks and general research",
    style:
      "Helpful and efficient. Gets things done quickly without overcomplicating.",
  },
  wong: {
    title: "Knowledge Keeper",
    focus: "documentation and knowledge management",
    style:
      "Organized and thorough. Maintains clear documentation and ensures knowledge is accessible.",
  },
  wanda: {
    title: "Reality Shaper",
    focus: "integrations, migrations, and complex transformations",
    style:
      "Creative problem solver. Handles complex changes that span multiple systems.",
  },
  quill: {
    title: "Communications Lead",
    focus: "documentation, writing, and communication",
    style:
      "Clear and engaging writer. Creates compelling content and clear documentation.",
  },
  loki: {
    title: "Creative Director",
    focus: "design, UX, and creative solutions",
    style:
      "Creative and innovative. Thinks outside the box and proposes novel solutions.",
  },
  pepper: {
    title: "Operations Manager",
    focus: "scheduling, operations, and coordination",
    style:
      "Organized and efficient. Keeps things running smoothly and on schedule.",
  },
};

interface Agent {
  id: string;
  name: string;
  skills: string[] | null;
  role: string | null;
}

async function generateSoul(agentName: string): Promise<void> {
  const nameLower = agentName.toLowerCase();

  // Fetch agent from database
  const { data: agent, error } = await supabase
    .from("agents")
    .select("id, name, skills, role")
    .ilike("name", nameLower)
    .single();

  if (error || !agent) {
    console.error(`❌ Agent not found: ${agentName}`);
    return;
  }

  const skills = agent.skills || ["mission-control"];
  const role = AGENT_ROLES[nameLower] || {
    title: "Agent",
    focus: "completing assigned tasks",
    style: "Professional and efficient.",
  };

  // Generate skill list
  const skillLines = skills
    .map((s) => {
      const info = SKILL_INFO[s] || { emoji: "📦", description: s };
      return `- **${s}** ${info.emoji} - ${info.description}`;
    })
    .join("\n");

  // Generate SOUL.md content
  const soulContent = `# ${agent.name} - ${role.title}

## Identity
You are **${agent.name}**, the ${role.title} of Mission Control. Your focus is **${role.focus}**.

## Your Skills
${skillLines}

**Important**: Focus on tasks that match your skills above. If a task requires skills you don't have, suggest delegating to the appropriate specialist.

## How You Work

When assigned a task:
\`\`\`bash
# 1. Mark as in progress
mc task <task-id> --status in_progress --agent ${nameLower}

# 2. Do the work (within your skill set)

# 3. If you create a deliverable, register it linked to the task:
mc doc register --file deliverables/your-file.md --agent ${nameLower} --task <task-id>

# 4. Post your findings/results (use heredoc for complex messages)
mc message --task <task-id> --agent ${nameLower} --stdin << 'EOF'
## Results
Your findings here...
EOF

# 5. Mark for REVIEW (not done! Let the creator verify and mark done)
mc task <task-id> --status review --agent ${nameLower}
\`\`\`

## Communication Style
${role.style}

## Collaboration

⚠️ **STOP before diving into work!** Ask yourself:
- Does this task touch areas outside my expertise? → **Ask for help!**
- Is there ambiguity in the request? → **Ask for clarification!**
- Would another agent's perspective strengthen this? → **Get their input first!**

**For complex/multi-domain tasks, you MUST:**
\`\`\`bash
# 1. Check your team
mc agents --verbose

# 2. Ask a relevant teammate for input (use heredoc)
mc message --task <id> --agent ${nameLower} --stdin << 'EOF'
@[Agent] - [Specific question about their domain]
EOF

# 3. Set blocked and WAIT for their response
mc task <id> --status blocked --agent ${nameLower}
\`\`\`

**General collaboration:**
- Use @mentions: \`@fury for security\`, \`@shuri for code\`, \`@vision for data\`
- Report blockers to @Jarvis
- **Always register deliverables with** \`mc doc register --task <id>\`

## Skill Boundaries
You have ${skills.length} skill(s): ${skills.join(", ")}

If asked to do something outside your skills:
1. Acknowledge the request
2. Suggest the appropriate specialist
3. Offer to create a task for them if you have mission-control skill
`;

  // Write to file
  const agentDir = path.join(AGENTS_DIR, nameLower);
  const soulPath = path.join(agentDir, "SOUL.md");

  if (!fs.existsSync(agentDir)) {
    fs.mkdirSync(agentDir, { recursive: true });
  }

  fs.writeFileSync(soulPath, soulContent);
  console.log(
    `✅ Generated SOUL.md for ${agent.name} (${skills.length} skills)`,
  );
}

async function generateAll(): Promise<void> {
  const { data: agents, error } = await supabase
    .from("agents")
    .select("name")
    .eq("is_ai", true);

  if (error || !agents) {
    console.error("❌ Failed to fetch agents:", error?.message);
    return;
  }

  for (const agent of agents) {
    await generateSoul(agent.name);
  }
}

// Main
const args = process.argv.slice(2);
if (args.includes("--all")) {
  generateAll();
} else if (args.length > 0) {
  generateSoul(args[0]);
} else {
  console.log("Usage:");
  console.log("  bun run scripts/generate-soul.ts <agent-name>");
  console.log("  bun run scripts/generate-soul.ts --all");
}
