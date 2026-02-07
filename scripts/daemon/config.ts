/**
 * Daemon configuration and constants.
 */

export { SUPABASE_URL, SUPABASE_SERVICE_KEY } from "../shared/supabase";

// Timing
export const TRIGGER_COOLDOWN = 5 * 60 * 1000; // 5 min
export const CLEANUP_INTERVAL = 5 * 60 * 1000; // 5 min
export const HEARTBEAT_TIMEOUT = 20 * 60 * 1000; // 20 min
export const STATUS_CHECK_INTERVAL = 5 * 60 * 1000; // 5 min
export const DOCUMENT_SCAN_INTERVAL = 10 * 60 * 1000; // 10 min
export const AUTO_ARCHIVE_INTERVAL = 60 * 60 * 1000; // 1 hour
export const JARVIS_HEARTBEAT_INTERVAL = 15 * 60 * 1000; // 15 min
export const HEIMDALL_POLL_INTERVAL = 30 * 1000; // 30s — batch poll for pending events
export const AGENT_TIMEOUT = 180000; // 3 min
export const JARVIS_TIMEOUT = 300000; // 5 min

// Limits
export const MAX_PROCESSED_IDS = 1000;
