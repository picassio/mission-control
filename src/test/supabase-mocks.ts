/**
 * Supabase test mocks and utilities
 */

import type {
  Agent,
  Task,
  Activity,
  Message,
  User,
} from "../lib/database.types";

// ============================================
// Mock Data Factories
// ============================================

export function createMockAgent(overrides: Partial<Agent> = {}): Agent {
  return {
    id: crypto.randomUUID(),
    name: "Test Agent",
    role: "Developer",
    description: "A test agent",
    status: "idle",
    level: "specialist",
    current_task_id: null,
    session_key: `agent:test:${Date.now()}`,
    avatar_emoji: "🤖",
    color: "#3B82F6",
    specialties: ["testing"],
    heartbeat_cron_offset: 0,
    last_heartbeat: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    // New fields
    soul: null,
    workspace_path: null,
    model_config: { primary: "kimi-coding/k2p5" },
    skills: ["mission-control"],
    is_default: false,
    heartbeat_interval: 900,
    metadata: {},
    ...overrides,
  };
}

export function createMockTask(overrides: Partial<Task> = {}): Task {
  return {
    id: crypto.randomUUID(),
    title: "Test Task",
    description: "A test task description",
    status: "inbox",
    priority: "medium",
    assignee_ids: [],
    creator_id: null,
    parent_task_id: null,
    due_date: null,
    tags: [],
    completed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    planning_complete: false,
    planning_spec: null,
    skip_testing: false,
    tester_agent_id: null,
    test_attempts: 0,
    max_test_attempts: 3,
    ...overrides,
  };
}

export function createMockUser(overrides: Partial<User> = {}): User {
  return {
    id: crypto.randomUUID(),
    email: "test@example.com",
    name: "Test User",
    avatar_url: null,
    role: "member",
    email_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    last_login_at: new Date().toISOString(),
    ...overrides,
  };
}

export function createMockActivity(
  overrides: Partial<Activity> = {},
): Activity {
  return {
    id: crypto.randomUUID(),
    type: "task_created",
    agent_id: null,
    user_id: null,
    task_id: null,
    document_id: null,
    message: "Test activity",
    metadata: null,
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

export function createMockMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: crypto.randomUUID(),
    task_id: null,
    from_agent_id: null,
    from_user_id: null,
    content: "Test message",
    attachments: [],
    mentions: [],
    is_system_message: false,
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

// ============================================
// Preset Agents (matching seed data)
// ============================================

export const mockAgents: Agent[] = [
  createMockAgent({
    name: "Jarvis",
    role: "Squad Lead",
    level: "lead",
    avatar_emoji: "🎯",
    color: "#3B82F6",
    specialties: ["coordination", "delegation"],
    session_key: "agent:main:main",
  }),
  createMockAgent({
    name: "Shuri",
    role: "Tech Innovator",
    level: "specialist",
    avatar_emoji: "⚡",
    color: "#8B5CF6",
    specialties: ["architecture", "performance"],
    session_key: "agent:main:shuri",
  }),
  createMockAgent({
    name: "Friday",
    role: "Assistant AI",
    level: "intern",
    avatar_emoji: "🤖",
    color: "#64748B",
    specialties: ["assistance", "research"],
    session_key: "agent:main:friday",
  }),
];

// ============================================
// Mock Supabase Client
// ============================================

export const mockSupabaseClient = {
  from: (_table: string) => ({
    select: () => ({
      order: () => ({
        then: (resolve: (result: { data: unknown[]; error: null }) => void) => {
          resolve({ data: [], error: null });
        },
      }),
      eq: () => ({
        single: () => ({
          then: (resolve: (result: { data: null; error: null }) => void) => {
            resolve({ data: null, error: null });
          },
        }),
      }),
    }),
    insert: () => ({
      select: () => ({
        single: () => ({
          then: (resolve: (result: { data: null; error: null }) => void) => {
            resolve({ data: null, error: null });
          },
        }),
      }),
    }),
    update: () => ({
      eq: () => ({
        select: () => ({
          single: () => ({
            then: (resolve: (result: { data: null; error: null }) => void) => {
              resolve({ data: null, error: null });
            },
          }),
        }),
      }),
    }),
    delete: () => ({
      eq: () => ({
        then: (resolve: (result: { error: null }) => void) => {
          resolve({ error: null });
        },
      }),
    }),
  }),
  auth: {
    getSession: () => Promise.resolve({ data: { session: null }, error: null }),
    getUser: () => Promise.resolve({ data: { user: null }, error: null }),
    signInWithPassword: () =>
      Promise.resolve({ data: { user: null, session: null }, error: null }),
    signUp: () =>
      Promise.resolve({ data: { user: null, session: null }, error: null }),
    signOut: () => Promise.resolve({ error: null }),
    onAuthStateChange: () => ({
      data: { subscription: { unsubscribe: () => {} } },
    }),
  },
  channel: () => ({
    on: () => ({ subscribe: () => ({}) }),
    subscribe: () => ({}),
    unsubscribe: () => {},
  }),
};

// ============================================
// Test Utilities
// ============================================

export function waitFor(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
