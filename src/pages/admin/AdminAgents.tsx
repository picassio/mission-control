/**
 * Admin Agents Page - TimeFlow-inspired agent management
 *
 * Features:
 * - Agent cards grid
 * - Create/Edit/Delete agents
 * - SOUL editor
 * - Skills configuration
 */

import { useState, useCallback, useEffect } from "react";
import {
  Bot,
  Plus,
  RefreshCw,
  Search,
  Pencil,
  Trash2,
  FileText,
  Wrench,
  Sparkles,
  AlertTriangle,
  Wifi,
  WifiOff,
  Clock,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { useAgents } from "../../hooks";
import { agentSyncApi } from "../../lib/api";
import { AdminLayout } from "./AdminLayout";
import { AgentFormModal } from "../../components/AgentFormModal";
import { SoulEditorModal } from "../../components/SoulEditorModal";
import { SkillSelectorModal } from "../../components/SkillSelectorModal";
import {
  IdentityEditorModal,
  type IdentityData,
} from "../../components/IdentityEditorModal";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { useToast } from "../../components/Toast";
import type {
  Agent,
  CreateAgentInput,
  UpdateAgentInput,
} from "../../lib/database.types";

type ModalState =
  | { type: "none" }
  | { type: "create" }
  | { type: "edit"; agent: Agent }
  | { type: "identity"; agent: Agent }
  | { type: "soul"; agent: Agent }
  | { type: "skills"; agent: Agent }
  | { type: "delete"; agent: Agent };

// Status configuration
const STATUS_CONFIG = {
  active: {
    label: "Online",
    icon: Wifi,
    color: "text-emerald-400",
    dot: "bg-emerald-400",
  },
  blocked: {
    label: "Blocked",
    icon: WifiOff,
    color: "text-rose-400",
    dot: "bg-rose-400",
  },
  idle: {
    label: "Standby",
    icon: Clock,
    color: "text-amber-400",
    dot: "bg-amber-400",
  },
  offline: {
    label: "Offline",
    icon: WifiOff,
    color: "text-base-500",
    dot: "bg-base-500",
  },
} as const;

// Level configuration
const LEVEL_CONFIG = {
  lead: { label: "Lead", className: "bg-amber-500/20 text-amber-400" },
  specialist: {
    label: "Specialist",
    className: "bg-accent-500/20 text-accent-400",
  },
  intern: { label: "Intern", className: "bg-purple-500/20 text-purple-400" },
} as const;

export function AdminAgents() {
  const { data: agents, loading, refetch } = useAgents();
  const [modal, setModal] = useState<ModalState>({ type: "none" });
  const [searchQuery, setSearchQuery] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [apiServerRunning, setApiServerRunning] = useState<boolean | null>(
    null,
  );
  const toast = useToast();

  // Check API server on mount
  useEffect(() => {
    agentSyncApi
      .healthCheck()
      .then(setApiServerRunning)
      .catch(() => setApiServerRunning(false));
  }, []);

  const closeModal = () => setModal({ type: "none" });

  // Filter agents
  const filteredAgents = agents?.filter(
    (agent) =>
      searchQuery === "" ||
      agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.role.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  // Create agent
  const handleCreate = useCallback(
    async (data: CreateAgentInput | UpdateAgentInput) => {
      setActionLoading(true);
      try {
        const meta = (data as Record<string, unknown>).metadata as { cron?: { schedule: string; message: string } | null } | undefined;
        await agentSyncApi.createAgent({
          name: data.name || "New Agent",
          role: data.role,
          description: data.description,
          avatar_emoji: data.avatar_emoji || "🤖",
          color: data.color,
          model_config: data.model_config as { primary: string } | undefined,
          is_default: data.is_default,
          skills: ["mission-control"],
          metadata: meta,
          cron: meta?.cron,
        });
        toast.success("Agent Created", `${data.name} has been created`);
        closeModal();
        refetch();
      } catch (error) {
        toast.error("Failed to create agent", String(error));
      } finally {
        setActionLoading(false);
      }
    },
    [refetch, toast],
  );

  // Update agent
  const handleUpdate = useCallback(
    async (data: CreateAgentInput | UpdateAgentInput) => {
      if (modal.type !== "edit") return;
      setActionLoading(true);
      try {
        const updateMeta = (data as Record<string, unknown>).metadata as { cron?: { schedule: string; message: string } | null } | undefined;
        await agentSyncApi.updateAgent({
          id: modal.agent.id, ...data,
          metadata: updateMeta,
          cron: updateMeta?.cron,
        });
        toast.success(
          "Agent Updated",
          `${data.name || modal.agent.name} has been updated`,
        );
        closeModal();
        refetch();
      } catch (error) {
        toast.error("Failed to update agent", String(error));
      } finally {
        setActionLoading(false);
      }
    },
    [modal, refetch, toast],
  );

  // Delete agent
  const handleDelete = useCallback(async () => {
    if (modal.type !== "delete") return;
    setActionLoading(true);
    try {
      await agentSyncApi.deleteAgent({ id: modal.agent.id });
      toast.success("Agent Deleted", `${modal.agent.name} has been removed`);
      closeModal();
      refetch();
    } catch (error) {
      toast.error("Failed to delete agent", String(error));
    } finally {
      setActionLoading(false);
    }
  }, [modal, refetch, toast]);

  // Save SOUL
  const handleSaveSoul = useCallback(
    async (soul: string) => {
      if (modal.type !== "soul") return;
      setActionLoading(true);
      try {
        await agentSyncApi.updateAgent({ id: modal.agent.id, soul });
        toast.success("SOUL Saved", "Agent personality updated");
        closeModal();
        refetch();
      } catch (error) {
        toast.error("Failed to save SOUL", String(error));
      } finally {
        setActionLoading(false);
      }
    },
    [modal, refetch, toast],
  );

  // Save Identity
  const handleSaveIdentity = useCallback(
    async (identity: IdentityData) => {
      if (modal.type !== "identity") return;
      setActionLoading(true);
      try {
        await agentSyncApi.updateAgent({
          id: modal.agent.id,
          name: identity.name,
          role: identity.role,
          avatar_emoji: identity.emoji,
        });
        toast.success("Identity Saved", "Agent identity updated");
        closeModal();
        refetch();
      } catch (error) {
        toast.error("Failed to save identity", String(error));
      } finally {
        setActionLoading(false);
      }
    },
    [modal, refetch, toast],
  );

  return (
    <AdminLayout
      title="Agents"
      description="Manage AI agents and their configurations"
      icon={<Bot className="w-6 h-6 text-accent-500" />}
      actions={
        <div className="flex items-center gap-3">
          <button
            onClick={() => refetch()}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-2 bg-base-800 hover:bg-base-700 border border-base-700 rounded-lg text-sm text-base-300 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            onClick={() => setModal({ type: "create" })}
            disabled={!apiServerRunning}
            className="flex items-center gap-2 px-4 py-2 bg-accent-500 hover:bg-accent-600 text-base-950 font-medium rounded-lg text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            <span>New Agent</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* API Server Warning */}
        {apiServerRunning === false && (
          <div className="flex items-center gap-3 p-4 bg-amber-500/10 border border-amber-500/20 rounded-lg">
            <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-amber-400">
                Agent API Server Offline
              </p>
              <p className="text-xs text-amber-400/80">
                Start the server with:{" "}
                <code className="font-mono">
                  bun run scripts/agent-api-server.ts
                </code>
              </p>
            </div>
          </div>
        )}

        {/* Search */}
        <div className="bg-base-900 rounded-xl border border-base-800 p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-base-500" />
            <input
              type="search"
              placeholder="Search agents by name or role..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-base-800 border border-base-700 rounded-lg text-sm text-base-200 placeholder-base-500 focus:outline-none focus:ring-2 focus:ring-accent-500/50 focus:border-accent-500"
            />
          </div>
        </div>

        {/* Agents Grid */}
        {loading ? (
          <AgentsSkeleton />
        ) : filteredAgents?.length === 0 ? (
          <EmptyState
            searchQuery={searchQuery}
            onClear={() => setSearchQuery("")}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredAgents?.map((agent) => (
              <AgentCard
                key={agent.id}
                agent={agent}
                onEdit={() => setModal({ type: "edit", agent })}
                onIdentity={() => setModal({ type: "identity", agent })}
                onSoul={() => setModal({ type: "soul", agent })}
                onSkills={() => setModal({ type: "skills", agent })}
                onDelete={() => setModal({ type: "delete", agent })}
              />
            ))}
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard
            label="Total"
            value={agents?.length || 0}
            color="text-base-100"
          />
          <StatCard
            label="Online"
            value={agents?.filter((a) => a.status === "active").length || 0}
            color="text-emerald-400"
          />
          <StatCard
            label="Standby"
            value={agents?.filter((a) => a.status === "idle").length || 0}
            color="text-amber-400"
          />
          <StatCard
            label="Offline"
            value={agents?.filter((a) => a.status === "offline").length || 0}
            color="text-base-500"
          />
        </div>
      </div>

      {/* Modals */}
      {modal.type === "create" && (
        <AgentFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={handleCreate}
          loading={actionLoading}
        />
      )}

      {modal.type === "edit" && (
        <AgentFormModal
          isOpen={true}
          agent={modal.agent}
          onClose={closeModal}
          onSave={handleUpdate}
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
          onSave={async () => {}}
          loading={actionLoading}
        />
      )}

      {modal.type === "identity" && (
        <IdentityEditorModal
          isOpen={true}
          agent={modal.agent}
          onClose={closeModal}
          onSave={handleSaveIdentity}
          loading={actionLoading}
        />
      )}

      {modal.type === "delete" && (
        <ConfirmDialog
          isOpen={true}
          title="Delete Agent"
          message={`Are you sure you want to delete "${modal.agent.name}"? This action cannot be undone.`}
          confirmText="Delete"
          variant="danger"
          isLoading={actionLoading}
          onConfirm={handleDelete}
          onCancel={closeModal}
        />
      )}
    </AdminLayout>
  );
}

// ============================================================================
// Sub-components
// ============================================================================

interface AgentCardProps {
  agent: Agent;
  onEdit: () => void;
  onIdentity: () => void;
  onSoul: () => void;
  onSkills: () => void;
  onDelete: () => void;
}

function AgentCard({
  agent,
  onEdit,
  onIdentity,
  onSoul,
  onSkills,
  onDelete,
}: AgentCardProps) {
  const statusConfig = STATUS_CONFIG[agent.status] || STATUS_CONFIG.offline;
  const levelConfig = LEVEL_CONFIG[agent.level] || LEVEL_CONFIG.specialist;

  return (
    <div className="bg-base-900 rounded-xl border border-base-800 overflow-hidden hover:border-base-700 transition-colors">
      <div className="p-4">
        {/* Header */}
        <div className="flex items-start gap-3">
          <div className="relative flex-shrink-0">
            <div className="w-12 h-12 rounded-full bg-base-800 flex items-center justify-center text-2xl border border-base-700">
              {agent.avatar_emoji}
            </div>
            <div
              className={cn(
                "absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-base-900",
                statusConfig.dot,
              )}
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-base-100 truncate">
                {agent.name}
              </h3>
              <span
                className={cn(
                  "px-1.5 py-0.5 text-[10px] font-medium rounded",
                  levelConfig.className,
                )}
              >
                {levelConfig.label}
              </span>
            </div>
            <p className="text-xs text-base-500 truncate">{agent.role}</p>
            <div className="flex items-center gap-1.5 mt-1">
              <span
                className={cn("w-1.5 h-1.5 rounded-full", statusConfig.dot)}
              />
              <span
                className={cn("text-[11px] font-medium", statusConfig.color)}
              >
                {statusConfig.label}
              </span>
            </div>
          </div>
        </div>

        {/* Specialties */}
        {agent.specialties && agent.specialties.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {agent.specialties.slice(0, 3).map((specialty) => (
              <span
                key={specialty}
                className="px-2 py-0.5 text-[10px] font-medium rounded bg-base-800 text-base-400"
              >
                {specialty}
              </span>
            ))}
            {agent.specialties.length > 3 && (
              <span className="text-[10px] text-base-500">
                +{agent.specialties.length - 3}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex border-t border-base-800 divide-x divide-base-800">
        <button
          onClick={onEdit}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs text-base-400 hover:text-base-200 hover:bg-base-800/50 transition-colors"
          title="Edit basic info"
        >
          <Pencil className="w-3.5 h-3.5" />
          Edit
        </button>
        <button
          onClick={onIdentity}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs text-base-400 hover:text-base-200 hover:bg-base-800/50 transition-colors"
          title="Edit identity (name, creature, vibe)"
        >
          <Sparkles className="w-3.5 h-3.5" />
          ID
        </button>
        <button
          onClick={onSoul}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs text-base-400 hover:text-base-200 hover:bg-base-800/50 transition-colors"
          title="Edit SOUL (personality & guidelines)"
        >
          <FileText className="w-3.5 h-3.5" />
          SOUL
        </button>
        <button
          onClick={onSkills}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs text-base-400 hover:text-base-200 hover:bg-base-800/50 transition-colors"
          title="Manage skills"
        >
          <Wrench className="w-3.5 h-3.5" />
          Skills
        </button>
        <button
          onClick={onDelete}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
          title="Delete agent"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Del
        </button>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="bg-base-900 rounded-xl border border-base-800 p-4 text-center">
      <div className={cn("text-2xl font-bold", color)}>{value}</div>
      <div className="text-xs text-base-500 mt-1">{label}</div>
    </div>
  );
}

function EmptyState({
  searchQuery,
  onClear,
}: {
  searchQuery: string;
  onClear: () => void;
}) {
  return (
    <div className="bg-base-900 rounded-xl border border-base-800 p-12">
      <div className="flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 rounded-full bg-base-800 flex items-center justify-center mb-4">
          <Bot className="w-8 h-8 text-base-600" />
        </div>
        <h3 className="text-lg font-medium text-base-200 mb-1">
          {searchQuery ? "No agents found" : "No agents yet"}
        </h3>
        <p className="text-sm text-base-500 max-w-sm">
          {searchQuery
            ? "Try adjusting your search query"
            : "Create your first AI agent to get started"}
        </p>
        {searchQuery && (
          <button
            onClick={onClear}
            className="mt-4 text-sm text-accent-400 hover:text-accent-300"
          >
            Clear search
          </button>
        )}
      </div>
    </div>
  );
}

function AgentsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div
          key={i}
          className="bg-base-900 rounded-xl border border-base-800 p-4 space-y-3 animate-pulse"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-base-800" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-24 bg-base-800 rounded" />
              <div className="h-3 w-32 bg-base-800 rounded" />
            </div>
          </div>
          <div className="h-6 bg-base-800 rounded" />
        </div>
      ))}
    </div>
  );
}

export default AdminAgents;
