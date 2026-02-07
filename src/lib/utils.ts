import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merge class names with tailwind-merge
 * Handles conditional classes and deduplication
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

// Re-export time formatters from formatters.ts (single source of truth)
// Legacy: some components import from utils, some from formatters
export {
  formatRelativeTime,
  formatRelativeTimeShort,
  formatDate,
  formatDateTime,
  formatTime,
  formatDuration,
  formatClockTime,
  formatClockDate,
} from "./formatters";
