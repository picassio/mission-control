/**
 * Shared modules for Mission Control scripts.
 *
 * Usage:
 *   import { createServiceClient, SUPABASE_URL } from "./shared/supabase";
 *   import { readConfig, writeConfig, upsertAgent } from "./shared/openclaw";
 *   import { createWorkspace, readSoul, AGENTS_DIR } from "./shared/workspace";
 */

export * from "./supabase";
export * from "./openclaw";
export * from "./workspace";
