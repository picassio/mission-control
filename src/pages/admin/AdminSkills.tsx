/**
 * Admin Skills Page - TimeFlow-inspired skills management
 *
 * Features:
 * - Skills list from OpenClaw
 * - Sync status
 * - Search and filter
 */

import { useState, useEffect, useCallback } from "react";
import {
  Wrench,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { AdminLayout } from "./AdminLayout";
import { agentSyncApi } from "../../lib/api";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../components/Toast";
import { formatRelativeTime } from "../../lib/formatters";

interface Skill {
  id: string;
  name: string;
  description: string | null;
  tools: Array<{ name: string; description?: string }> | null;
  created_at: string;
}

export function AdminSkills() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [apiServerRunning, setApiServerRunning] = useState<boolean | null>(
    null,
  );
  const toast = useToast();

  const loadSkills = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("skills")
        .select("*")
        .order("name");

      if (error) throw error;
      setSkills((data || []) as Skill[]);
      setLastSync(new Date().toISOString());
    } catch (error) {
      console.error("Failed to load skills:", error);
      toast.error("Failed to load skills");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const checkApiAndLoadSkills = useCallback(async () => {
    const running = await agentSyncApi.healthCheck().catch(() => false);
    setApiServerRunning(running);
    loadSkills();
  }, [loadSkills]);

  // Check API server and load skills
  useEffect(() => {
    checkApiAndLoadSkills();
  }, [checkApiAndLoadSkills]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await agentSyncApi.syncSkills();
      await loadSkills();
      toast.success(
        "Skills Synced",
        "Successfully synced skills from OpenClaw",
      );
    } catch (error) {
      console.error("Failed to sync skills:", error);
      toast.error("Failed to sync skills");
    } finally {
      setSyncing(false);
    }
  };

  // Filter skills
  const filteredSkills = skills.filter(
    (skill) =>
      searchQuery === "" ||
      skill.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      skill.description?.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <AdminLayout
      title="Skills"
      description="Manage agent skills from OpenClaw"
      icon={<Wrench className="w-6 h-6 text-accent-500" />}
      actions={
        <div className="flex items-center gap-3">
          {lastSync && (
            <span className="text-xs text-base-500 hidden sm:inline">
              Last sync: {formatRelativeTime(lastSync)}
            </span>
          )}
          <button
            onClick={handleSync}
            disabled={syncing || !apiServerRunning}
            className="flex items-center gap-2 px-4 py-2 bg-accent-500 hover:bg-accent-600 text-base-950 font-medium rounded-lg text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={cn("w-4 h-4", syncing && "animate-spin")} />
            <span>{syncing ? "Syncing..." : "Sync Skills"}</span>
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
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-base-500" />
              <input
                type="search"
                placeholder="Search skills..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-base-800 border border-base-700 rounded-lg text-sm text-base-200 placeholder-base-500 focus:outline-none focus:ring-2 focus:ring-accent-500/50 focus:border-accent-500"
              />
            </div>
            <div className="flex items-center gap-2 text-sm text-base-400">
              <Wrench className="w-4 h-4" />
              <span>{skills.length} skills available</span>
            </div>
          </div>
        </div>

        {/* Skills Grid */}
        {loading ? (
          <SkillsSkeleton />
        ) : filteredSkills.length === 0 ? (
          <EmptyState
            searchQuery={searchQuery}
            onClear={() => setSearchQuery("")}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredSkills.map((skill) => (
              <SkillCard key={skill.name} skill={skill} />
            ))}
          </div>
        )}

        {/* Info */}
        <div className="bg-base-900 rounded-xl border border-base-800 p-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-blue-500/10">
              <ExternalLink className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <h3 className="text-sm font-medium text-base-200">
                OpenClaw Integration
              </h3>
              <p className="text-xs text-base-500 mt-1">
                Skills are loaded from your OpenClaw configuration. Use the Sync
                button to refresh the list when you add or modify skills in
                OpenClaw.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

// ============================================================================
// Sub-components
// ============================================================================

function SkillCard({ skill }: { skill: Skill }) {
  const hasTools = skill.tools && skill.tools.length > 0;

  return (
    <div className="bg-base-900 rounded-xl border border-base-800 p-4 hover:border-base-700 transition-colors">
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-accent-500/10">
          <Wrench className="w-5 h-5 text-accent-400" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-base-100">{skill.name}</h3>
          {skill.description && (
            <p className="text-xs text-base-500 mt-1 line-clamp-2">
              {skill.description}
            </p>
          )}
        </div>
      </div>

      {/* Tools */}
      {hasTools && (
        <div className="mt-3 pt-3 border-t border-base-800">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] font-medium uppercase tracking-wider text-base-500">
              Tools ({skill.tools!.length})
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {skill.tools!.slice(0, 4).map((tool) => (
              <span
                key={tool.name}
                className="px-2 py-0.5 text-[10px] font-medium rounded bg-base-800 text-base-400"
                title={tool.description}
              >
                {tool.name}
              </span>
            ))}
            {skill.tools!.length > 4 && (
              <span className="px-2 py-0.5 text-[10px] text-base-500">
                +{skill.tools!.length - 4} more
              </span>
            )}
          </div>
        </div>
      )}

      {/* Status */}
      <div className="flex items-center gap-2 mt-3">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
        <span className="text-[11px] text-emerald-400 font-medium">
          Available
        </span>
      </div>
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
          <Wrench className="w-8 h-8 text-base-600" />
        </div>
        <h3 className="text-lg font-medium text-base-200 mb-1">
          {searchQuery ? "No skills found" : "No skills available"}
        </h3>
        <p className="text-sm text-base-500 max-w-sm">
          {searchQuery
            ? "Try adjusting your search query"
            : "Click Sync Skills to load skills from OpenClaw"}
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

function SkillsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div
          key={i}
          className="bg-base-900 rounded-xl border border-base-800 p-4 space-y-3 animate-pulse"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-base-800" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-24 bg-base-800 rounded" />
              <div className="h-3 w-full bg-base-800 rounded" />
            </div>
          </div>
          <div className="h-8 bg-base-800 rounded" />
        </div>
      ))}
    </div>
  );
}

export default AdminSkills;
