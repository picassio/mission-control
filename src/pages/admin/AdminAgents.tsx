/**
 * Admin agents management page.
 */

import { useState } from "react";
import { useAgents } from "../../hooks";
import { agentsApi } from "../../lib/api";
import { AdminLayout } from "./AdminLayout";
import { Skeleton, EmptyState } from "../../components/LoadingStates";
import type { Agent, AgentStatus } from "../../lib/database.types";

export function AdminAgents() {
  const { data: agents, loading, refetch } = useAgents();
  const [error, setError] = useState<string | null>(null);
  
  const handleStatusToggle = async (agent: Agent) => {
    try {
      const newStatus: AgentStatus = agent.status === "active" ? "offline" : "active";
      await agentsApi.updateStatus(agent.id, newStatus);
      refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update agent");
    }
  };
  
  return (
    <AdminLayout title="Agent Management">
      <div className="space-y-4">
        {/* Header */}
        <p className="text-[--color-text-secondary]">
          Manage AI agents and their status
        </p>
        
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
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
        ) : agents?.length === 0 ? (
          <EmptyState 
            icon="🤖" 
            title="No agents configured" 
            description="Run migrations to seed agents"
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {agents?.map((agent) => (
              <AgentCard
                key={agent.id}
                agent={agent}
                onToggleStatus={() => handleStatusToggle(agent)}
              />
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

interface AgentCardProps {
  agent: Agent;
  onToggleStatus: () => void;
}

function AgentCard({ agent, onToggleStatus }: AgentCardProps) {
  const isOnline = agent.status === "active" || 
    Boolean(agent.last_heartbeat && Date.now() - new Date(agent.last_heartbeat).getTime() < 20 * 60 * 1000);
  
  return (
    <div className="bg-[--color-bg-card] rounded-lg border border-[--color-border] p-4">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div 
            className="w-12 h-12 rounded-full flex items-center justify-center text-2xl"
            style={{ backgroundColor: agent.color + "20" }}
          >
            {agent.avatar_emoji}
          </div>
          <div>
            <h3 className="font-semibold">{agent.name}</h3>
            <p className="text-sm text-[--color-text-muted]">{agent.role}</p>
          </div>
        </div>
        <StatusIndicator online={isOnline} />
      </div>
      
      {/* Level */}
      <div className="mb-3">
        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
          agent.level === 'lead' ? 'bg-purple-100 text-purple-700' :
          agent.level === 'specialist' ? 'bg-blue-100 text-blue-700' :
          'bg-gray-100 text-gray-700'
        }`}>
          {agent.level.toUpperCase()}
        </span>
      </div>
      
      {/* Specialties */}
      <div className="mb-4">
        <p className="text-xs text-[--color-text-muted] uppercase mb-1">Specialties</p>
        <div className="flex flex-wrap gap-1">
          {agent.specialties.slice(0, 3).map((spec) => (
            <span 
              key={spec}
              className="px-2 py-0.5 bg-[--color-bg-main] rounded text-xs"
            >
              {spec}
            </span>
          ))}
          {agent.specialties.length > 3 && (
            <span className="px-2 py-0.5 text-xs text-[--color-text-muted]">
              +{agent.specialties.length - 3}
            </span>
          )}
        </div>
      </div>
      
      {/* Actions */}
      <div className="pt-2 border-t border-[--color-border]">
        <button
          onClick={onToggleStatus}
          className={`w-full px-3 py-1.5 text-sm rounded-md transition-colors ${
            agent.status === "active"
              ? "bg-red-100 text-red-700 hover:bg-red-200"
              : "bg-green-100 text-green-700 hover:bg-green-200"
          }`}
        >
          {agent.status === "active" ? "Set Offline" : "Set Active"}
        </button>
      </div>
    </div>
  );
}

function StatusIndicator({ online }: { online: boolean }) {
  return (
    <div className="flex items-center gap-1">
      <div className={`w-2 h-2 rounded-full ${online ? "bg-green-500" : "bg-gray-400"}`} />
      <span className={`text-xs ${online ? "text-green-600" : "text-gray-500"}`}>
        {online ? "Online" : "Offline"}
      </span>
    </div>
  );
}

export default AdminAgents;
