/**
 * Admin agents management page.
 * Full CRUD with SOUL editing and skill configuration.
 */

import { useState, useCallback } from "react";
import { useAgents } from "../../hooks";
import { agentSyncApi } from "../../lib/api";
import { AdminLayout } from "./AdminLayout";
import { Skeleton, EmptyState } from "../../components/LoadingStates";
import { AgentFormModal } from "../../components/AgentFormModal";
import { SoulEditorModal } from "../../components/SoulEditorModal";
import { SkillSelectorModal } from "../../components/SkillSelectorModal";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import type { Agent, CreateAgentInput, UpdateAgentInput } from "../../lib/database.types";

type ModalState = 
  | { type: "none" }
  | { type: "create" }
  | { type: "edit"; agent: Agent }
  | { type: "soul"; agent: Agent }
  | { type: "skills"; agent: Agent }
  | { type: "delete"; agent: Agent };

export function AdminAgents() {
  const { data: agents, loading, refetch } = useAgents();
  const [modal, setModal] = useState<ModalState>({ type: "none" });
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"idle" | "syncing" | "success" | "error">("idle");
  
  // Check if agent API server is running
  const [apiServerRunning, setApiServerRunning] = useState<boolean | null>(null);
  
  // Check API server on mount
  useState(() => {
    agentSyncApi.healthCheck().then(setApiServerRunning);
  });
  
  const closeModal = () => setModal({ type: "none" });
  
  // Create agent
  const handleCreate = useCallback(async (data: CreateAgentInput) => {
    setActionLoading(true);
    setError(null);
    try {
      const result = await agentSyncApi.createAgent({
        name: data.name,
        role: data.role,
        description: data.description,
        avatar_emoji: data.avatar_emoji,
        color: data.color,
        model_config: data.model_config,
        heartbeat_interval: data.heartbeat_interval,
        is_default: data.is_default,
      });
      
      if (!result.success) {
        throw new Error(result.error || "Failed to create agent");
      }
      
      await refetch();
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create agent");
      throw err;
    } finally {
      setActionLoading(false);
    }
  }, [refetch]);
  
  // Update agent
  const handleUpdate = useCallback(async (data: UpdateAgentInput) => {
    if (modal.type !== "edit") return;
    
    setActionLoading(true);
    setError(null);
    try {
      const result = await agentSyncApi.updateAgent({
        id: modal.agent.id,
        name: data.name,
        role: data.role,
        description: data.description,
        avatar_emoji: data.avatar_emoji,
        color: data.color,
        model_config: data.model_config,
        heartbeat_interval: data.heartbeat_interval,
        is_default: data.is_default,
      });
      
      if (!result.success) {
        throw new Error(result.error || "Failed to update agent");
      }
      
      await refetch();
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update agent");
      throw err;
    } finally {
      setActionLoading(false);
    }
  }, [modal, refetch]);
  
  // Delete agent
  const handleDelete = useCallback(async () => {
    if (modal.type !== "delete") return;
    
    setActionLoading(true);
    setError(null);
    try {
      const result = await agentSyncApi.deleteAgent({ id: modal.agent.id });
      
      if (!result.success) {
        throw new Error(result.error || "Failed to delete agent");
      }
      
      await refetch();
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete agent");
    } finally {
      setActionLoading(false);
    }
  }, [modal, refetch]);
  
  // Update SOUL
  const handleSaveSoul = useCallback(async (soul: string) => {
    if (modal.type !== "soul") return;
    
    setActionLoading(true);
    setError(null);
    try {
      const result = await agentSyncApi.updateAgent({
        id: modal.agent.id,
        soul,
      });
      
      if (!result.success) {
        throw new Error(result.error || "Failed to save SOUL");
      }
      
      await refetch();
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save SOUL");
      throw err;
    } finally {
      setActionLoading(false);
    }
  }, [modal, refetch]);
  
  // Update skills
  const handleSaveSkills = useCallback(async (skillNames: string[]) => {
    if (modal.type !== "skills") return;
    
    setActionLoading(true);
    setError(null);
    try {
      const result = await agentSyncApi.updateAgent({
        id: modal.agent.id,
        skills: skillNames,
      });
      
      if (!result.success) {
        throw new Error(result.error || "Failed to save skills");
      }
      
      await refetch();
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save skills");
      throw err;
    } finally {
      setActionLoading(false);
    }
  }, [modal, refetch]);
  
  // Toggle status (not implemented yet - would need direct DB update)
  const handleStatusToggle = async (_agent: Agent) => {
    // Status toggle not yet implemented via sync API
    // For now just refetch
    refetch();
  };
  
  // Sync all agents
  const handleSyncAll = async () => {
    setSyncStatus("syncing");
    try {
      const result = await agentSyncApi.syncAll();
      if (result.success) {
        setSyncStatus("success");
        await refetch();
        setTimeout(() => setSyncStatus("idle"), 3000);
      } else {
        setSyncStatus("error");
        setError(result.error || "Sync failed");
      }
    } catch (err) {
      setSyncStatus("error");
      setError(err instanceof Error ? err.message : "Sync failed");
    }
  };
  
  return (
    <AdminLayout title="Agent Management">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-[--color-text-secondary]">
              Create, edit, and manage AI agents
            </p>
            {apiServerRunning === false && (
              <p className="text-sm text-yellow-600 mt-1">
                ⚠️ Agent API server not running. Start with: <code className="bg-yellow-100 px-1 rounded">tmux a -t agent-api</code>
              </p>
            )}
          </div>
          
          <div className="flex gap-2">
            <button
              onClick={handleSyncAll}
              disabled={syncStatus === "syncing"}
              className="btn btn-secondary text-sm"
            >
              {syncStatus === "syncing" ? "Syncing..." : 
               syncStatus === "success" ? "✓ Synced" : 
               "🔄 Sync All"}
            </button>
            <button
              onClick={() => setModal({ type: "create" })}
              className="btn btn-primary text-sm"
            >
              + New Agent
            </button>
          </div>
        </div>
        
        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md flex justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)}>✕</button>
          </div>
        )}
        
        {/* Agents Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        ) : agents?.length === 0 ? (
          <EmptyState 
            icon="🤖" 
            title="No agents configured" 
            description="Create your first agent to get started"
            action={
              <button
                onClick={() => setModal({ type: "create" })}
                className="btn btn-primary mt-4"
              >
                Create Agent
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {agents?.map((agent) => (
              <AgentCard
                key={agent.id}
                agent={agent}
                onEdit={() => setModal({ type: "edit", agent })}
                onEditSoul={() => setModal({ type: "soul", agent })}
                onEditSkills={() => setModal({ type: "skills", agent })}
                onDelete={() => setModal({ type: "delete", agent })}
                onToggleStatus={() => handleStatusToggle(agent)}
              />
            ))}
          </div>
        )}
      </div>
      
      {/* Modals */}
      {modal.type === "create" && (
        <AgentFormModal
          isOpen={true}
          agent={null}
          onClose={closeModal}
          onSave={(data) => handleCreate(data as CreateAgentInput)}
          loading={actionLoading}
        />
      )}
      
      {modal.type === "edit" && (
        <AgentFormModal
          isOpen={true}
          agent={modal.agent}
          onClose={closeModal}
          onSave={(data) => handleUpdate(data as UpdateAgentInput)}
          loading={actionLoading}
        />
      )}
      
      {modal.type === "soul" && (
        <SoulEditorModal
          isOpen={true}
          agent={modal.agent}
          onClose={closeModal}
          onSave={handleSaveSoul}
          loading={actionLoading}
        />
      )}
      
      {modal.type === "skills" && (
        <SkillSelectorModal
          isOpen={true}
          agent={modal.agent}
          onClose={closeModal}
          onSave={handleSaveSkills}
          loading={actionLoading}
        />
      )}
      
      {modal.type === "delete" && (
        <ConfirmDialog
          isOpen={true}
          title="Delete Agent"
          message={`Are you sure you want to delete ${modal.agent.name}? This will archive the workspace and remove the agent from OpenClaw.`}
          confirmText="Delete"
          variant="danger"
          onConfirm={handleDelete}
          onCancel={closeModal}
          isLoading={actionLoading}
        />
      )}
    </AdminLayout>
  );
}

interface AgentCardProps {
  agent: Agent;
  onEdit: () => void;
  onEditSoul: () => void;
  onEditSkills: () => void;
  onDelete: () => void;
  onToggleStatus: () => void;
}

function AgentCard({ 
  agent, 
  onEdit, 
  onEditSoul, 
  onEditSkills, 
  onDelete,
}: AgentCardProps) {
  const isOnline = agent.status === "active" || 
    Boolean(agent.last_heartbeat && Date.now() - new Date(agent.last_heartbeat).getTime() < 20 * 60 * 1000);
  
  const lastHeartbeat = agent.last_heartbeat 
    ? formatRelativeTime(new Date(agent.last_heartbeat))
    : "Never";
  
  return (
    <div className="bg-[--color-bg-card] rounded-lg border border-[--color-border] overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-[--color-border]">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div 
              className="w-14 h-14 rounded-full flex items-center justify-center text-2xl"
              style={{ backgroundColor: agent.color + "20" }}
            >
              {agent.avatar_emoji}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-lg">{agent.name}</h3>
                {agent.is_default && (
                  <span className="text-xs bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded">
                    ⭐ Default
                  </span>
                )}
              </div>
              <p className="text-sm text-[--color-text-muted]">{agent.role}</p>
            </div>
          </div>
          <StatusIndicator online={isOnline} />
        </div>
      </div>
      
      {/* Info */}
      <div className="p-4 space-y-3">
        {/* Model */}
        <div>
          <p className="text-xs text-[--color-text-muted] uppercase">Model</p>
          <p className="text-sm font-mono truncate">
            {(agent.model_config as { primary?: string } | null)?.primary || "Not configured"}
          </p>
        </div>
        
        {/* Skills */}
        <div>
          <p className="text-xs text-[--color-text-muted] uppercase mb-1">Skills</p>
          <div className="flex flex-wrap gap-1">
            {(agent.skills || []).slice(0, 4).map((skill) => (
              <span 
                key={skill}
                className="px-2 py-0.5 bg-[--color-bg-main] rounded text-xs"
              >
                {skill}
              </span>
            ))}
            {(agent.skills || []).length > 4 && (
              <span className="px-2 py-0.5 text-xs text-[--color-text-muted]">
                +{(agent.skills || []).length - 4}
              </span>
            )}
            {(!agent.skills || agent.skills.length === 0) && (
              <span className="text-xs text-[--color-text-muted]">None configured</span>
            )}
          </div>
        </div>
        
        {/* Heartbeat */}
        <div className="flex items-center justify-between text-xs text-[--color-text-muted]">
          <span>Last heartbeat</span>
          <span>{lastHeartbeat}</span>
        </div>
        
        {/* Level Badge */}
        <div>
          <span className={`px-2 py-0.5 rounded text-xs font-medium ${
            agent.level === 'lead' ? 'bg-purple-100 text-purple-700' :
            agent.level === 'specialist' ? 'bg-blue-100 text-blue-700' :
            'bg-gray-100 text-gray-700'
          }`}>
            {agent.level?.toUpperCase() || "AGENT"}
          </span>
        </div>
      </div>
      
      {/* Actions */}
      <div className="p-3 bg-[--color-bg-main] border-t border-[--color-border] flex gap-2">
        <button
          onClick={onEdit}
          className="flex-1 px-3 py-1.5 text-sm rounded-md bg-[--color-bg-card] border border-[--color-border] hover:bg-[--color-border] transition-colors"
        >
          ✏️ Edit
        </button>
        <button
          onClick={onEditSoul}
          className="flex-1 px-3 py-1.5 text-sm rounded-md bg-[--color-bg-card] border border-[--color-border] hover:bg-[--color-border] transition-colors"
          title="Edit SOUL"
        >
          🧠 SOUL
        </button>
        <button
          onClick={onEditSkills}
          className="flex-1 px-3 py-1.5 text-sm rounded-md bg-[--color-bg-card] border border-[--color-border] hover:bg-[--color-border] transition-colors"
          title="Configure Skills"
        >
          🔧 Skills
        </button>
        <button
          onClick={onDelete}
          className="px-3 py-1.5 text-sm rounded-md text-red-600 hover:bg-red-50 transition-colors"
          title="Delete Agent"
        >
          🗑️
        </button>
      </div>
    </div>
  );
}

function StatusIndicator({ online }: { online: boolean }) {
  return (
    <div className="flex items-center gap-1">
      <div className={`w-2.5 h-2.5 rounded-full ${online ? "bg-green-500 animate-pulse" : "bg-gray-400"}`} />
      <span className={`text-xs font-medium ${online ? "text-green-600" : "text-gray-500"}`}>
        {online ? "Online" : "Offline"}
      </span>
    </div>
  );
}

function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export default AdminAgents;
