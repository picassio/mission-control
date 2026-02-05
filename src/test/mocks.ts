import { vi } from "vitest";
import type {
  Agent,
  Task,
  Activity,
  Message,
  User,
} from "../lib/database.types";

// ============================================
// Mock Factories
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

// ============================================
// Mock Agent Data (matches seed data)
// ============================================

export const mockAgents: Agent[] = [
  createMockAgent({
    id: "agent-jarvis",
    name: "Jarvis",
    role: "Squad Lead",
    description: "The coordinator",
    status: "active",
    level: "lead",
    session_key: "agent:main:main",
    avatar_emoji: "🎯",
    color: "#3B82F6",
    specialties: ["coordination", "delegation"],
    last_heartbeat: new Date().toISOString(),
  }),
  createMockAgent({
    id: "agent-shuri",
    name: "Shuri",
    role: "Tech Innovator",
    description: "Developer",
    status: "active",
    level: "specialist",
    session_key: "agent:main:shuri",
    avatar_emoji: "⚡",
    color: "#8B5CF6",
    specialties: ["development", "coding"],
    last_heartbeat: new Date().toISOString(),
  }),
  createMockAgent({
    id: "agent-friday",
    name: "Friday",
    role: "Assistant AI",
    description: "Assistant",
    status: "idle",
    level: "intern",
    session_key: "agent:main:friday",
    avatar_emoji: "🤖",
    color: "#64748B",
    specialties: ["assistance", "research"],
    last_heartbeat: null,
  }),
];

// ============================================
// Mock Task Data
// ============================================

export const mockTasks: Task[] = [
  createMockTask({
    id: "task-1",
    title: "Fix login bug",
    description: "Users cannot login with email",
    status: "in_progress",
    priority: "high",
    assignee_ids: ["agent-shuri"],
    tags: ["bug", "auth"],
  }),
  createMockTask({
    id: "task-2",
    title: "Write documentation",
    description: "API documentation needed",
    status: "inbox",
    priority: "medium",
    assignee_ids: [],
    tags: ["docs"],
  }),
  createMockTask({
    id: "task-3",
    title: "Review PR",
    description: "Review pricing page PR",
    status: "assigned",
    priority: "high",
    assignee_ids: ["agent-jarvis"],
    tags: [],
  }),
];

// ============================================
// Mock Activity Data
// ============================================

export const mockActivities: Activity[] = [
  {
    id: "activity-1",
    type: "task_created",
    message: "Jarvis created task: Fix login bug",
    agent_id: "agent-jarvis",
    user_id: null,
    task_id: "task-1",
    document_id: null,
    metadata: null,
    created_at: new Date(Date.now() - 60000).toISOString(),
  },
  {
    id: "activity-2",
    type: "message_sent",
    message: 'Shuri commented on "Fix login bug"',
    agent_id: "agent-shuri",
    user_id: null,
    task_id: "task-1",
    document_id: null,
    metadata: null,
    created_at: new Date(Date.now() - 30000).toISOString(),
  },
];

// ============================================
// Mock Messages
// ============================================

export const mockMessages: Message[] = [
  {
    id: "msg-1",
    task_id: "task-1",
    from_agent_id: "agent-shuri",
    from_user_id: null,
    content: "Found the issue, working on a fix",
    attachments: [],
    mentions: [],
    is_system_message: false,
    created_at: new Date(Date.now() - 120000).toISOString(),
  },
  {
    id: "msg-2",
    task_id: "task-1",
    from_agent_id: "agent-jarvis",
    from_user_id: null,
    content: "@Shuri great, let me know when ready for review",
    attachments: [],
    mentions: ["agent-shuri"],
    is_system_message: false,
    created_at: new Date(Date.now() - 60000).toISOString(),
  },
];

// ============================================
// Mock Config
// ============================================

export const mockConfig = {
  "heartbeat.intervalMinutes": 15,
  "heartbeat.staggerMinutes": 2,
  "heartbeat.timeoutMinutes": 20,
  "ui.activityFeedLimit": 30,
  "ui.taskCardTagLimit": 2,
  "task.statuses": [
    "inbox",
    "assigned",
    "in_progress",
    "review",
    "done",
    "blocked",
  ],
  "task.priorities": ["low", "medium", "high", "urgent"],
  "agent.levels": ["intern", "specialist", "lead"],
};

// ============================================
// Mock Hooks
// ============================================

export function createMockUseQuery<T>(data: T) {
  return vi.fn(() => ({ data, loading: false, error: null, refetch: vi.fn() }));
}

export function createMockUseMutation() {
  const mutate = vi.fn().mockResolvedValue(undefined);
  return vi.fn(() => ({
    mutate,
    mutateAsync: mutate,
    loading: false,
    error: null,
  }));
}

// ============================================
// Mock Supabase
// ============================================

export const mockSupabase = {
  from: vi.fn(() => ({
    select: vi.fn(() => ({
      order: vi.fn(() => Promise.resolve({ data: [], error: null })),
      eq: vi.fn(() => ({
        single: vi.fn(() => Promise.resolve({ data: null, error: null })),
      })),
    })),
    insert: vi.fn(() => ({
      select: vi.fn(() => ({
        single: vi.fn(() => Promise.resolve({ data: null, error: null })),
      })),
    })),
    update: vi.fn(() => ({
      eq: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: null, error: null })),
        })),
      })),
    })),
    delete: vi.fn(() => ({
      eq: vi.fn(() => Promise.resolve({ error: null })),
    })),
  })),
  auth: {
    getSession: vi.fn(() =>
      Promise.resolve({ data: { session: null }, error: null }),
    ),
    getUser: vi.fn(() =>
      Promise.resolve({ data: { user: null }, error: null }),
    ),
    signInWithPassword: vi.fn(() =>
      Promise.resolve({ data: { user: null, session: null }, error: null }),
    ),
    signUp: vi.fn(() =>
      Promise.resolve({ data: { user: null, session: null }, error: null }),
    ),
    signOut: vi.fn(() => Promise.resolve({ error: null })),
    onAuthStateChange: vi.fn(() => ({
      data: { subscription: { unsubscribe: vi.fn() } },
    })),
  },
  channel: vi.fn(() => ({
    on: vi.fn(() => ({ subscribe: vi.fn(() => ({})) })),
    subscribe: vi.fn(() => ({})),
    unsubscribe: vi.fn(),
  })),
};

// ============================================
// Vitest Mocks
// ============================================

// Mock the supabase module
vi.mock("../lib/supabase", () => ({
  supabase: mockSupabase,
}));
