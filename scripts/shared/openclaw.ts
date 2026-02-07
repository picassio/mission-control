/**
 * Shared OpenClaw config read/write.
 *
 * Used by: agent-api-server, agent-sync, sync-agent-skills
 */

import * as fs from "fs";
import * as path from "path";

export const OPENCLAW_CONFIG = path.join(
  process.env.HOME || "~",
  ".openclaw",
  "openclaw.json",
);

export interface OpenClawAgentEntry {
  id: string;
  default?: boolean;
  workspace: string;
  tools?: { profile?: string; allow?: string[] };
  [key: string]: unknown;
}

export interface OpenClawConfig {
  agents?: {
    defaults?: Record<string, unknown>;
    list?: OpenClawAgentEntry[];
  };
  [key: string]: unknown;
}

export function readConfig(): OpenClawConfig {
  try {
    const content = fs.readFileSync(OPENCLAW_CONFIG, "utf-8");
    return JSON.parse(content);
  } catch {
    console.error("❌ Failed to read OpenClaw config at", OPENCLAW_CONFIG);
    return {};
  }
}

export function writeConfig(config: OpenClawConfig): void {
  fs.writeFileSync(OPENCLAW_CONFIG, JSON.stringify(config, null, 2));
}

/**
 * Get or create the agents list from config.
 */
export function getAgentsList(config: OpenClawConfig): OpenClawAgentEntry[] {
  if (!config.agents) config.agents = {};
  if (!config.agents.list) config.agents.list = [];
  return config.agents.list;
}

/**
 * Find an agent entry by id.
 */
export function findAgent(
  config: OpenClawConfig,
  agentId: string,
): OpenClawAgentEntry | undefined {
  return getAgentsList(config).find((a) => a.id === agentId);
}

/**
 * Add or update an agent in the config.
 */
export function upsertAgent(
  config: OpenClawConfig,
  entry: OpenClawAgentEntry,
): void {
  const list = getAgentsList(config);
  const idx = list.findIndex((a) => a.id === entry.id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...entry };
  } else {
    list.push(entry);
  }
}

/**
 * Remove an agent from the config by id.
 */
export function removeAgent(config: OpenClawConfig, agentId: string): boolean {
  const list = getAgentsList(config);
  const idx = list.findIndex((a) => a.id === agentId);
  if (idx >= 0) {
    list.splice(idx, 1);
    return true;
  }
  return false;
}
