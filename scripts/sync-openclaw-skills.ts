#!/usr/bin/env bun
/**
 * Sync OpenClaw Skills to Database
 *
 * Fetches skills from OpenClaw CLI and syncs them to the Supabase skills table.
 * Run this periodically or after installing new skills.
 *
 * Usage:
 *   bun run scripts/sync-openclaw-skills.ts
 */

import { createClient } from "@supabase/supabase-js";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

interface OpenClawSkill {
  name: string;
  description: string;
  emoji: string;
  eligible: boolean;
  disabled: boolean;
  source: "openclaw-bundled" | "openclaw-managed";
  homepage?: string;
  missing?: {
    bins: string[];
    anyBins: string[];
    env: string[];
    config: string[];
    os: string[];
  };
}

interface OpenClawSkillsResponse {
  workspaceDir: string;
  managedSkillsDir: string;
  skills: OpenClawSkill[];
}

async function fetchOpenClawSkills(): Promise<OpenClawSkill[]> {
  try {
    console.log("📡 Fetching skills from OpenClaw...");
    const { stdout } = await execAsync("openclaw skills list --json", {
      timeout: 30000,
    });
    const response: OpenClawSkillsResponse = JSON.parse(stdout);
    console.log(`   Found ${response.skills.length} skills`);
    return response.skills;
  } catch (error) {
    console.error("❌ Failed to fetch OpenClaw skills:", error);
    return [];
  }
}

async function syncSkillsToDatabase(skills: OpenClawSkill[]) {
  console.log("\n🔄 Syncing to database...");

  let created = 0;
  let updated = 0;
  let errors = 0;

  for (const skill of skills) {
    const skillData = {
      name: skill.name,
      description: skill.description || null,
      emoji: skill.emoji || "🔧",
      skill_path:
        skill.source === "openclaw-managed"
          ? `~/.openclaw/skills/${skill.name}/SKILL.md`
          : null,
      requires: skill.missing
        ? {
            bins: skill.missing.bins || [],
            env: skill.missing.env || [],
            os: skill.missing.os || [],
          }
        : {},
      enabled: skill.eligible && !skill.disabled,
      is_system: skill.source === "openclaw-bundled",
    };

    // Upsert (insert or update)
    const { error } = await supabase
      .from("skills")
      .upsert(skillData, { onConflict: "name" });

    if (error) {
      console.error(`   ❌ Failed to sync ${skill.name}:`, error.message);
      errors++;
    } else {
      // Check if it was created or updated
      const { data: existing } = await supabase
        .from("skills")
        .select("created_at, updated_at")
        .eq("name", skill.name)
        .single();

      if (existing && existing.created_at === existing.updated_at) {
        created++;
      } else {
        updated++;
      }
    }
  }

  console.log(`\n✅ Sync complete:`);
  console.log(`   Created: ${created}`);
  console.log(`   Updated: ${updated}`);
  console.log(`   Errors: ${errors}`);
}

async function main() {
  console.log("🔧 OpenClaw Skills Sync\n");

  const skills = await fetchOpenClawSkills();

  if (skills.length === 0) {
    console.log(
      "No skills found. Make sure OpenClaw is installed and running.",
    );
    process.exit(1);
  }

  // Show summary
  const eligible = skills.filter((s) => s.eligible && !s.disabled);
  const bundled = skills.filter((s) => s.source === "openclaw-bundled");
  const managed = skills.filter((s) => s.source === "openclaw-managed");

  console.log(`\n📊 Summary:`);
  console.log(`   Total: ${skills.length}`);
  console.log(`   Eligible (ready): ${eligible.length}`);
  console.log(`   Bundled: ${bundled.length}`);
  console.log(`   Managed (user): ${managed.length}`);

  await syncSkillsToDatabase(skills);

  // Show eligible skills
  console.log(`\n🎯 Eligible Skills (${eligible.length}):`);
  for (const skill of eligible) {
    console.log(
      `   ${skill.emoji} ${skill.name} - ${skill.description?.substring(0, 50)}...`,
    );
  }
}

main().catch(console.error);
