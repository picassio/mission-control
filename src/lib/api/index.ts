/**
 * API Module Exports
 * Central export for all API functions
 */

export { agentsApi } from './agents';
export { tasksApi, type KanbanBoard } from './tasks';
export { messagesApi, type MessageWithAgent } from './messages';
export { activitiesApi, type ActivityWithRelations } from './activities';
export { authApi, type AuthUser, type SignUpParams, type SignInParams } from './auth';

// Re-export supabase client for direct access
export { supabase, supabaseAdmin } from '../supabase';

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
  AgentStatus,
  AgentLevel,
  TaskStatus,
  TaskPriority,
  DocumentType,
  NotificationType,
  ActivityType,
  UserRole,
} from '../database.types';
