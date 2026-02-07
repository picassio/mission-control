/**
 * Daemon configuration and constants.
 */

export const SUPABASE_URL = process.env.SUPABASE_URL;
export const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Timing
export const TRIGGER_COOLDOWN = 5 * 60 * 1000; // 5 min
export const CLEANUP_INTERVAL = 5 * 60 * 1000; // 5 min
export const HEARTBEAT_TIMEOUT = 20 * 60 * 1000; // 20 min
export const STATUS_CHECK_INTERVAL = 5 * 60 * 1000; // 5 min
export const DOCUMENT_SCAN_INTERVAL = 10 * 60 * 1000; // 10 min
export const JARVIS_HEARTBEAT_INTERVAL = 15 * 60 * 1000; // 15 min
export const HEIMDALL_DEBOUNCE = 2000; // 2s
export const AGENT_TIMEOUT = 180000; // 3 min
export const JARVIS_TIMEOUT = 300000; // 5 min

// Limits
export const MAX_PROCESSED_IDS = 1000;
