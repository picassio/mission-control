/**
 * Hooks Module Exports
 * Central export for all React hooks
 */

// Core hooks
export { useSupabaseQuery, useSupabaseMutation } from "./useSupabaseQuery";

// Data hooks
export {
  useAgents,
  useAgent,
  useAgentsByStatus,
  useAgentMutations,
  useActiveAgentCount,
  useAgentSelect,
} from "./useAgents";

export {
  useTasks,
  useKanban,
  useTask,
  useTaskWithDetails,
  useTaskMutations,
  useTaskCounts,
  useTaskSelect,
} from "./useTasks";

export {
  useActivities,
  useTaskActivities,
  useAgentActivities,
  useActivitiesByType,
  useActivityCounts,
  useLiveFeed,
} from "./useActivities";

export {
  useSkills,
  useEnabledSkills,
  useSkill,
  useSkillMutations,
} from "./useSkills";

export {
  useDocuments,
  useDocument,
  useDocumentContent,
  useTaskDocuments,
  useAgentDocuments,
  useScanDocuments,
  useDeleteDocument,
} from "./useDocuments";

export { useAgentEvents } from "./useAgentEvents";

// Auth hooks
export { useAuth, useRequireAuth, useRequireRole } from "./useAuth";

// Utility hooks
export { useIsMobile, useIsTouchDevice } from "./useIsMobile";
export { 
  useKeyboardShortcuts, 
  useKeyboardShortcutsHelp,
  COMMON_SHORTCUTS,
  type KeyboardShortcut 
} from "./useKeyboardShortcuts";
