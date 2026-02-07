/**
 * Agent Sync API Client
 *
 * Client for the local agent-api-server that handles OpenClaw synchronization.
 * This runs in the browser and calls the local API server.
 */

const AGENT_API_URL =
  import.meta.env.VITE_AGENT_API_URL || "http://localhost:3002";
const API_TIMEOUT = 3000;

export interface CronConfig {
  schedule: string;
  message: string;
}

export interface CreateAgentRequest {
  name: string;
  role?: string;
  description?: string;
  soul?: string;
  skills?: string[];
  model_config?: { primary: string };
  is_default?: boolean;
  avatar_emoji?: string;
  color?: string;
  metadata?: { cron?: CronConfig | null };
  cron?: CronConfig | null;
}

export interface UpdateAgentRequest {
  id: string;
  name?: string;
  role?: string;
  description?: string;
  soul?: string;
  skills?: string[];
  model_config?: { primary: string };
  is_default?: boolean;
  avatar_emoji?: string;
  color?: string;
  metadata?: { cron?: CronConfig | null };
  cron?: CronConfig | null;
}

export interface AgentSyncStatus {
  agents: Array<{
    name: string;
    status: string;
    is_default: boolean;
    inOpenClaw: boolean;
  }>;
  openclawAgentCount: number;
  gatewayRunning: boolean;
}

export interface SyncResult {
  success: boolean;
  error?: string;
  agent?: Record<string, unknown>;
  workspace?: string;
  gatewayReloaded?: boolean;
  archived?: string;
  results?: Array<{ name: string; synced: boolean; error?: string }>;
}

export interface SkillsSyncResult {
  success: boolean;
  total: number;
  synced: number;
  errors: number;
  error?: string;
}

import { supabase } from "../supabase";

async function getAuthHeader(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    return { Authorization: `Bearer ${session.access_token}` };
  }
  return {};
}

async function fetchApi<T>(
  endpoint: string,
  options?: RequestInit,
): Promise<T> {
  const authHeader = await getAuthHeader();
  
  const response = await fetch(`${AGENT_API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeader,
      ...options?.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || `API error: ${response.status}`);
  }

  return data;
}

export const agentSyncApi = {
  /**
   * Check if the agent API server is running
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await fetch(`${AGENT_API_URL}/health`, {
        method: "GET",
        signal: AbortSignal.timeout(API_TIMEOUT),
      });
      return response.ok;
    } catch {
      return false;
    }
  },

  /**
   * Get sync status for all agents
   */
  async getStatus(): Promise<AgentSyncStatus> {
    return fetchApi<AgentSyncStatus>("/api/agents/status");
  },

  /**
   * Create a new agent (in DB + OpenClaw + workspace)
   */
  async createAgent(data: CreateAgentRequest): Promise<SyncResult> {
    return fetchApi<SyncResult>("/api/agents/create", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  /**
   * Update an agent (in DB + sync to OpenClaw)
   */
  async updateAgent(data: UpdateAgentRequest): Promise<SyncResult> {
    return fetchApi<SyncResult>("/api/agents/update", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  /**
   * Delete an agent (from DB + OpenClaw, archive workspace)
   */
  async deleteAgent(idOrName: {
    id?: string;
    name?: string;
  }): Promise<SyncResult> {
    return fetchApi<SyncResult>("/api/agents/delete", {
      method: "POST",
      body: JSON.stringify(idOrName),
    });
  },

  /**
   * Sync all agents from DB to OpenClaw
   */
  async syncAll(): Promise<SyncResult> {
    return fetchApi<SyncResult>("/api/agents/sync", {
      method: "POST",
    });
  },

  /**
   * Sync a single agent to OpenClaw
   */
  async syncOne(idOrName: { id?: string; name?: string }): Promise<SyncResult> {
    return fetchApi<SyncResult>("/api/agents/sync-one", {
      method: "POST",
      body: JSON.stringify(idOrName),
    });
  },

  /**
   * Sync skills from OpenClaw to database
   */
  async syncSkills(): Promise<SkillsSyncResult> {
    return fetchApi<SkillsSyncResult>("/api/skills/sync");
  },

  /**
   * Sync agent skills to OpenClaw and regenerate SOUL.md
   * Call this after updating an agent's skills in the database
   */
  async syncAgentSkills(agentName: string): Promise<{
    success: boolean;
    updated: number;
    soulGenerated: number;
    error?: string;
  }> {
    return fetchApi("/api/skills/assign", {
      method: "POST",
      body: JSON.stringify({ agent_name: agentName }),
    });
  },
};
