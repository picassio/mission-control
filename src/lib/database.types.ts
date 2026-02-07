/**
 * Supabase Database Types
 * Generated from Mission Control schema
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// Enum types
export type UserRole = "admin" | "member" | "viewer";
export type AgentStatus = "idle" | "active" | "blocked" | "offline";
export type AgentLevel = "intern" | "specialist" | "lead";
export type TaskStatus =
  | "inbox"
  | "planning"
  | "assigned"
  | "in_progress"
  | "blocked"
  | "testing"
  | "review"
  | "done"
  | "archived";

// Planning spec from Q&A phase
export interface PlanningSpec {
  goal?: string;
  summary?: string;
  scope?: string[];
  audience?: string;
  constraints?: string[];
  success_criteria?: string[];
  deliverables?: string[];
}
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type DocumentType =
  | "deliverable"
  | "research"
  | "protocol"
  | "draft"
  | "reference"
  | "template";
export type NotificationType =
  | "mention"
  | "assignment"
  | "subscription"
  | "system";
export type ActivityType =
  | "task_created"
  | "task_updated"
  | "task_assigned"
  | "task_completed"
  | "message_sent"
  | "document_created"
  | "document_updated"
  | "agent_heartbeat"
  | "agent_status_changed"
  | "mention"
  | "user_login"
  | "user_logout";

export interface Database {
  public: {
    Tables: {
      config: {
        Row: {
          id: string;
          key: string;
          value: Json;
          description: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          key: string;
          value: Json;
          description?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          key?: string;
          value?: Json;
          description?: string | null;
          updated_at?: string;
        };
      };
      users: {
        Row: {
          id: string;
          email: string;
          name: string | null;
          avatar_url: string | null;
          role: UserRole;
          email_verified: boolean;
          created_at: string;
          updated_at: string;
          last_login_at: string | null;
        };
        Insert: {
          id: string;
          email: string;
          name?: string | null;
          avatar_url?: string | null;
          role?: UserRole;
          email_verified?: boolean;
          created_at?: string;
          updated_at?: string;
          last_login_at?: string | null;
        };
        Update: {
          id?: string;
          email?: string;
          name?: string | null;
          avatar_url?: string | null;
          role?: UserRole;
          email_verified?: boolean;
          created_at?: string;
          updated_at?: string;
          last_login_at?: string | null;
        };
      };
      user_preferences: {
        Row: {
          id: string;
          user_id: string | null;
          theme: string;
          notifications: Json;
          language: string;
          timezone: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          theme?: string;
          notifications?: Json;
          language?: string;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          theme?: string;
          notifications?: Json;
          language?: string;
          timezone?: string;
          updated_at?: string;
        };
      };
      agents: {
        Row: {
          id: string;
          name: string;
          role: string;
          description: string;
          status: AgentStatus;
          level: AgentLevel;
          current_task_id: string | null;
          session_key: string;
          avatar_emoji: string;
          color: string;
          specialties: string[];
          heartbeat_cron_offset: number;
          last_heartbeat: string | null;
          created_at: string;
          updated_at: string;
          // New fields for agent management
          soul: string | null;
          workspace_path: string | null;
          model_config: Json;
          skills: string[];
          is_default: boolean;
          heartbeat_interval: number;
          metadata: Json;
        };
        Insert: {
          id?: string;
          name: string;
          role: string;
          description: string;
          status?: AgentStatus;
          level?: AgentLevel;
          current_task_id?: string | null;
          session_key: string;
          avatar_emoji: string;
          color: string;
          specialties?: string[];
          heartbeat_cron_offset?: number;
          last_heartbeat?: string | null;
          created_at?: string;
          updated_at?: string;
          // New fields
          soul?: string | null;
          workspace_path?: string | null;
          model_config?: Json;
          skills?: string[];
          is_default?: boolean;
          heartbeat_interval?: number;
          metadata?: Json;
        };
        Update: {
          id?: string;
          name?: string;
          role?: string;
          description?: string;
          status?: AgentStatus;
          level?: AgentLevel;
          current_task_id?: string | null;
          session_key?: string;
          avatar_emoji?: string;
          color?: string;
          specialties?: string[];
          heartbeat_cron_offset?: number;
          last_heartbeat?: string | null;
          created_at?: string;
          updated_at?: string;
          // New fields
          soul?: string | null;
          workspace_path?: string | null;
          model_config?: Json;
          skills?: string[];
          is_default?: boolean;
          heartbeat_interval?: number;
          metadata?: Json;
        };
      };
      skills: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          emoji: string;
          skill_path: string | null;
          requires: Json;
          enabled: boolean;
          is_system: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          emoji?: string;
          skill_path?: string | null;
          requires?: Json;
          enabled?: boolean;
          is_system?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          emoji?: string;
          skill_path?: string | null;
          requires?: Json;
          enabled?: boolean;
          is_system?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      tasks: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          status: TaskStatus;
          priority: TaskPriority;
          assignee_ids: string[];
          creator_id: string | null;
          parent_task_id: string | null;
          due_date: string | null;
          tags: string[];
          completed_at: string | null;
          created_at: string;
          updated_at: string;
          // Planning fields
          planning_complete: boolean;
          planning_spec: PlanningSpec | null;
          // Testing fields
          tester_agent_id: string | null;
          test_attempts: number;
          max_test_attempts: number;
          skip_testing: boolean;
        };
        Insert: {
          id?: string;
          title: string;
          description?: string | null;
          status?: TaskStatus;
          priority?: TaskPriority;
          assignee_ids?: string[];
          creator_id?: string | null;
          parent_task_id?: string | null;
          due_date?: string | null;
          tags?: string[];
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
          // Planning fields
          planning_complete?: boolean;
          planning_spec?: PlanningSpec | null;
          // Testing fields
          tester_agent_id?: string | null;
          test_attempts?: number;
          max_test_attempts?: number;
          skip_testing?: boolean;
        };
        Update: {
          id?: string;
          title?: string;
          description?: string | null;
          status?: TaskStatus;
          priority?: TaskPriority;
          assignee_ids?: string[];
          creator_id?: string | null;
          parent_task_id?: string | null;
          due_date?: string | null;
          tags?: string[];
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
          // Planning fields
          planning_complete?: boolean;
          planning_spec?: PlanningSpec | null;
          // Testing fields
          tester_agent_id?: string | null;
          test_attempts?: number;
          max_test_attempts?: number;
          skip_testing?: boolean;
        };
      };
      messages: {
        Row: {
          id: string;
          task_id: string | null;
          from_agent_id: string | null;
          from_user_id: string | null;
          content: string;
          attachments: string[];
          mentions: string[];
          is_system_message: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          task_id?: string | null;
          from_agent_id?: string | null;
          from_user_id?: string | null;
          content: string;
          attachments?: string[];
          mentions?: string[];
          is_system_message?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          task_id?: string | null;
          from_agent_id?: string | null;
          from_user_id?: string | null;
          content?: string;
          attachments?: string[];
          mentions?: string[];
          is_system_message?: boolean;
          created_at?: string;
        };
      };
      documents: {
        Row: {
          id: string;
          title: string;
          content: string;
          type: DocumentType;
          task_id: string | null;
          author_id: string | null;
          creator_user_id: string | null;
          tags: string[];
          version: number;
          created_at: string;
          updated_at: string;
          // File support columns
          file_path: string | null;
          agent_id: string | null;
          file_size: number | null;
          mime_type: string | null;
        };
        Insert: {
          id?: string;
          title: string;
          content: string;
          type?: DocumentType;
          task_id?: string | null;
          author_id?: string | null;
          creator_user_id?: string | null;
          tags?: string[];
          version?: number;
          created_at?: string;
          updated_at?: string;
          file_path?: string | null;
          agent_id?: string | null;
          file_size?: number | null;
          mime_type?: string | null;
        };
        Update: {
          id?: string;
          title?: string;
          content?: string;
          type?: DocumentType;
          task_id?: string | null;
          author_id?: string | null;
          creator_user_id?: string | null;
          tags?: string[];
          version?: number;
          created_at?: string;
          updated_at?: string;
          file_path?: string | null;
          agent_id?: string | null;
          file_size?: number | null;
          mime_type?: string | null;
        };
      };
      activities: {
        Row: {
          id: string;
          type: ActivityType;
          agent_id: string | null;
          user_id: string | null;
          task_id: string | null;
          document_id: string | null;
          message: string;
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          type: ActivityType;
          agent_id?: string | null;
          user_id?: string | null;
          task_id?: string | null;
          document_id?: string | null;
          message: string;
          metadata?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          type?: ActivityType;
          agent_id?: string | null;
          user_id?: string | null;
          task_id?: string | null;
          document_id?: string | null;
          message?: string;
          metadata?: Json | null;
          created_at?: string;
        };
      };
      notifications: {
        Row: {
          id: string;
          mentioned_agent_id: string;
          source_agent_id: string | null;
          source_user_id: string | null;
          task_id: string | null;
          message_id: string | null;
          content: string;
          type: NotificationType;
          delivered: boolean;
          delivered_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          mentioned_agent_id: string;
          source_agent_id?: string | null;
          source_user_id?: string | null;
          task_id?: string | null;
          message_id?: string | null;
          content: string;
          type?: NotificationType;
          delivered?: boolean;
          delivered_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          mentioned_agent_id?: string;
          source_agent_id?: string | null;
          source_user_id?: string | null;
          task_id?: string | null;
          message_id?: string | null;
          content?: string;
          type?: NotificationType;
          delivered?: boolean;
          delivered_at?: string | null;
          created_at?: string;
        };
      };
      subscriptions: {
        Row: {
          id: string;
          agent_id: string | null;
          task_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          agent_id?: string | null;
          task_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          agent_id?: string | null;
          task_id?: string | null;
          created_at?: string;
        };
      };
      standups: {
        Row: {
          id: string;
          date: string;
          summary: string;
          completed_tasks: Json;
          in_progress_tasks: Json;
          blocked_tasks: Json;
          key_decisions: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          date: string;
          summary: string;
          completed_tasks?: Json;
          in_progress_tasks?: Json;
          blocked_tasks?: Json;
          key_decisions?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          date?: string;
          summary?: string;
          completed_tasks?: Json;
          in_progress_tasks?: Json;
          blocked_tasks?: Json;
          key_decisions?: Json;
          created_at?: string;
        };
      };
      audit_logs: {
        Row: {
          id: string;
          type: string;
          user_id: string | null;
          target_user_id: string | null;
          ip_address: string | null;
          user_agent: string | null;
          resource: string | null;
          action: string | null;
          details: Json | null;
          success: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          type: string;
          user_id?: string | null;
          target_user_id?: string | null;
          ip_address?: string | null;
          user_agent?: string | null;
          resource?: string | null;
          action?: string | null;
          details?: Json | null;
          success?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          type?: string;
          user_id?: string | null;
          target_user_id?: string | null;
          ip_address?: string | null;
          user_agent?: string | null;
          resource?: string | null;
          action?: string | null;
          details?: Json | null;
          success?: boolean;
          created_at?: string;
        };
      };
    };
    Views: Record<string, never>;
    Functions: {
      get_user_role: {
        Args: Record<string, never>;
        Returns: UserRole;
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      is_member_or_above: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: {
      user_role: UserRole;
      agent_status: AgentStatus;
      agent_level: AgentLevel;
      task_status: TaskStatus;
      task_priority: TaskPriority;
      document_type: DocumentType;
      notification_type: NotificationType;
      activity_type: ActivityType;
    };
  };
}

// Convenience types
export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type InsertTables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
export type UpdateTables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];

// Shorthand types
export type Agent = Tables<"agents">;
export type Task = Tables<"tasks">;
export type Message = Tables<"messages">;
export type Document = Tables<"documents">;
export type Activity = Tables<"activities">;
export type Notification = Tables<"notifications">;
export type User = Tables<"users">;
export type UserPreferences = Tables<"user_preferences">;
export type Config = Tables<"config">;
export type AuditLog = Tables<"audit_logs">;
export type Standup = Tables<"standups">;
export type Subscription = Tables<"subscriptions">;
export type Skill = Tables<"skills">;

// Agent management types
export interface AgentModelConfig {
  primary: string;
  fallback?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface CreateAgentInput {
  name: string;
  role: string;
  description: string;
  avatar_emoji?: string;
  color?: string;
  soul?: string;
  skills?: string[];
  model_config?: AgentModelConfig;
  is_default?: boolean;
  metadata?: Record<string, unknown>;
}

export interface UpdateAgentInput {
  name?: string;
  role?: string;
  description?: string;
  avatar_emoji?: string;
  color?: string;
  soul?: string;
  skills?: string[];
  model_config?: AgentModelConfig;
  is_default?: boolean;
  status?: AgentStatus;
  metadata?: Record<string, unknown>;
}
