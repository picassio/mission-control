/**
 * API Module Exports
 * Central export for all API functions
 */

export { agentsApi } from "./agents";
export { skillsApi } from "./skills";
export { agentSyncApi } from "./agentSync";
export type {
  CreateAgentRequest as SyncCreateAgentRequest,
  UpdateAgentRequest as SyncUpdateAgentRequest,
  AgentSyncStatus,
  SyncResult,
  SkillsSyncResult,
} from "./agentSync";
export { tasksApi, type KanbanBoard } from "./tasks";
export { messagesApi, type MessageWithAgent } from "./messages";
export { activitiesApi, type ActivityWithRelations } from "./activities";
export {
  authApi,
  type AuthUser,
  type SignUpParams,
  type SignInParams,
} from "./auth";

// Re-export supabase client for direct access
export { supabase } from "../supabase";

// Re-export types
export type {
  Agent,
  Task,
  Message,
  Document,
  Activity,
  Notification,
  User,
  UserPreferences,
  Config,
  AuditLog,
  Standup,
  Subscription,
  Skill,
  AgentStatus,
  AgentLevel,
  TaskStatus,
  TaskPriority,
  DocumentType,
  NotificationType,
  ActivityType,
  UserRole,
  CreateAgentInput,
  UpdateAgentInput,
  AgentModelConfig,
} from "../database.types";
