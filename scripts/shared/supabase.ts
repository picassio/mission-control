/**
 * Shared Supabase client initialization.
 *
 * Used by: agent-daemon, agent-api-server, agent-sync,
 *          generate-soul, sync-agent-skills, sync-openclaw-skills
 *
 * Loads config from ~/.mc/config.yaml if env vars are not set.
 */

import * as fs from "fs";
import * as path from "path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Load ~/.mc/config.yaml as fallback for env vars
function loadMcConfig(): Record<string, string> {
  try {
    const configPath = path.join(process.env.HOME || "~", ".mc", "config.yaml");
    if (!fs.existsSync(configPath)) return {};
    const content = fs.readFileSync(configPath, "utf-8");
    const config: Record<string, string> = {};
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const colonIdx = trimmed.indexOf(":");
      if (colonIdx === -1) continue;
      const key = trimmed.slice(0, colonIdx).trim();
      let value = trimmed.slice(colonIdx + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
        value = value.slice(1, -1);
      config[key] = value;
    }
    return config;
  } catch { return {}; }
}

const mcConfig = loadMcConfig();

export const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || mcConfig.supabase_url;
export const SUPABASE_SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || mcConfig.supabase_service_role_key;
export const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || mcConfig.supabase_anon_key;

/**
 * Create a Supabase service-role client.
 * Exits the process if credentials are missing.
 */
export function createServiceClient(): SupabaseClient {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    console.error("❌ Missing required environment variables:");
    if (!SUPABASE_URL) console.error("   - SUPABASE_URL");
    if (!SUPABASE_SERVICE_KEY) console.error("   - SUPABASE_SERVICE_ROLE_KEY");
    process.exit(1);
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
}

/**
 * Create a Supabase anon client (for auth operations).
 * Returns null if anon key not available.
 */
export function createAnonClient(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
