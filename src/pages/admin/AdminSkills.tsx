/**
 * Admin Skills Management Page
 *
 * View and sync skills from OpenClaw.
 * Skills are the source of truth from OpenClaw - we sync them to the database.
 */

import { useState } from "react";
import { useSkills } from "../../hooks/useSkills";
import { agentSyncApi } from "../../lib/api";
import { AdminLayout } from "./AdminLayout";
import { Skeleton, EmptyState } from "../../components/LoadingStates";
import type { Skill } from "../../lib/database.types";

export function AdminSkills() {
  const { data: skills, loading, refetch } = useSkills();
  const [syncStatus, setSyncStatus] = useState<
    "idle" | "syncing" | "success" | "error"
  >("idle");
  const [syncResult, setSyncResult] = useState<{
    total: number;
    synced: number;
    errors: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<
    "all" | "enabled" | "disabled" | "system"
  >("all");
  const [search, setSearch] = useState("");

  const handleSync = async () => {
    setSyncStatus("syncing");
    setError(null);
    setSyncResult(null);

    try {
      const result = await agentSyncApi.syncSkills();

      if (result.success) {
        setSyncStatus("success");
        setSyncResult({
          total: result.total,
          synced: result.synced,
          errors: result.errors,
        });
        await refetch();
        setTimeout(() => setSyncStatus("idle"), 5000);
      } else {
        setSyncStatus("error");
        setError(result.error || "Sync failed");
      }
    } catch (err) {
      setSyncStatus("error");
      setError(err instanceof Error ? err.message : "Sync failed");
    }
  };

  // Filter skills
  const filteredSkills =
    skills?.filter((skill) => {
      // Search filter
      const matchesSearch =
        search === "" ||
        skill.name.toLowerCase().includes(search.toLowerCase()) ||
        skill.description?.toLowerCase().includes(search.toLowerCase());

      // Category filter
      const matchesFilter =
        filter === "all" ||
        (filter === "enabled" && skill.enabled) ||
        (filter === "disabled" && !skill.enabled) ||
        (filter === "system" && skill.is_system);

      return matchesSearch && matchesFilter;
    }) || [];

  // Group by status
  const enabledCount = skills?.filter((s) => s.enabled).length || 0;
  const disabledCount = skills?.filter((s) => !s.enabled).length || 0;
  const systemCount = skills?.filter((s) => s.is_system).length || 0;

  return (
    <AdminLayout title="Skills Management">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-[--color-text-secondary]">
              Skills are synced from OpenClaw. Use the sync button to update.
            </p>
          </div>

          <button
            onClick={handleSync}
            disabled={syncStatus === "syncing"}
            className="btn btn-primary text-sm flex items-center gap-2"
          >
            {syncStatus === "syncing" ? (
              <>
                <span className="animate-spin">🔄</span>
                Syncing...
              </>
            ) : syncStatus === "success" ? (
              <>✅ Synced!</>
            ) : (
              <>🔄 Sync from OpenClaw</>
            )}
          </button>
        </div>

        {/* Sync Result */}
        {syncResult && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-md">
            Synced {syncResult.synced} of {syncResult.total} skills
            {syncResult.errors > 0 && ` (${syncResult.errors} errors)`}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md flex justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)}>✕</button>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard label="Total Skills" value={skills?.length || 0} />
          <StatCard label="Enabled" value={enabledCount} color="green" />
          <StatCard label="Disabled" value={disabledCount} color="gray" />
          <StatCard label="Bundled" value={systemCount} color="blue" />
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search skills..."
            className="input flex-1"
          />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            className="input w-full sm:w-40"
          >
            <option value="all">All Skills</option>
            <option value="enabled">Enabled</option>
            <option value="disabled">Disabled</option>
            <option value="system">Bundled</option>
          </select>
        </div>

        {/* Skills List */}
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ) : filteredSkills.length === 0 ? (
          <EmptyState
            icon="🔧"
            title={
              skills?.length === 0
                ? "No skills synced"
                : "No skills match your filter"
            }
            description={
              skills?.length === 0
                ? "Click 'Sync from OpenClaw' to load available skills"
                : "Try adjusting your search or filter"
            }
            action={
              skills?.length === 0 && (
                <button onClick={handleSync} className="btn btn-primary mt-4">
                  Sync Skills
                </button>
              )
            }
          />
        ) : (
          <div className="space-y-2">
            {filteredSkills.map((skill) => (
              <SkillRow key={skill.id} skill={skill} />
            ))}
          </div>
        )}

        {/* Help */}
        <div className="mt-8 p-4 bg-[--color-bg-main] rounded-lg">
          <h3 className="font-medium mb-2">📚 About Skills</h3>
          <ul className="text-sm text-[--color-text-muted] space-y-1">
            <li>
              • <strong>Skills</strong> are capabilities that agents can use
              (tools, integrations)
            </li>
            <li>
              • <strong>Bundled</strong> skills come with OpenClaw
            </li>
            <li>
              • <strong>Enabled</strong> skills have all requirements met
              (binaries, env vars)
            </li>
            <li>
              • Skills are assigned per-agent in the Agent Management page
            </li>
            <li>
              • To add custom skills, create them in{" "}
              <code>~/.openclaw/skills/</code>
            </li>
          </ul>
        </div>
      </div>
    </AdminLayout>
  );
}

interface StatCardProps {
  label: string;
  value: number;
  color?: "green" | "gray" | "blue";
}

function StatCard({ label, value, color }: StatCardProps) {
  const colorClasses = {
    green: "text-green-600",
    gray: "text-gray-500",
    blue: "text-blue-600",
  };

  return (
    <div className="bg-[--color-bg-card] rounded-lg border border-[--color-border] p-4">
      <p className="text-sm text-[--color-text-muted]">{label}</p>
      <p className={`text-2xl font-bold ${color ? colorClasses[color] : ""}`}>
        {value}
      </p>
    </div>
  );
}

interface SkillRowProps {
  skill: Skill;
}

function SkillRow({ skill }: SkillRowProps) {
  const requires = skill.requires as { bins?: string[]; env?: string[] } | null;
  const hasMissingDeps = requires?.bins?.length || requires?.env?.length;

  return (
    <div className="bg-[--color-bg-card] rounded-lg border border-[--color-border] p-4 flex items-start gap-4">
      {/* Icon */}
      <div className="text-2xl w-10 h-10 flex items-center justify-center bg-[--color-bg-main] rounded-lg">
        {skill.emoji || "🔧"}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-medium">{skill.name}</h3>

          {/* Badges */}
          {skill.is_system && (
            <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
              Bundled
            </span>
          )}
          {skill.enabled ? (
            <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded">
              Enabled
            </span>
          ) : (
            <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
              Disabled
            </span>
          )}
        </div>

        {skill.description && (
          <p className="text-sm text-[--color-text-muted] mt-1">
            {skill.description}
          </p>
        )}

        {/* Missing requirements */}
        {hasMissingDeps && (
          <div className="mt-2 text-xs text-yellow-600">
            <span className="font-medium">Missing: </span>
            {requires?.bins?.length ? `bins: ${requires.bins.join(", ")}` : ""}
            {requires?.bins?.length && requires?.env?.length ? " | " : ""}
            {requires?.env?.length ? `env: ${requires.env.join(", ")}` : ""}
          </div>
        )}

        {/* Path */}
        {skill.skill_path && (
          <p className="text-xs text-[--color-text-muted] mt-1 font-mono truncate">
            {skill.skill_path}
          </p>
        )}
      </div>

      {/* Status indicator */}
      <div
        className={`w-3 h-3 rounded-full ${skill.enabled ? "bg-green-500" : "bg-gray-300"}`}
      />
    </div>
  );
}

export default AdminSkills;
