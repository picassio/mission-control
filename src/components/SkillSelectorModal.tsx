/**
 * Skill Selector Modal
 * 
 * Select which skills an agent has access to.
 * Skills are synced from OpenClaw.
 * 
 * Uses the base Modal component with mobile slide-up behavior.
 */

import { useState, useEffect, useMemo } from "react";
import { Search, Check, Lock, AlertTriangle } from "lucide-react";
import { useSkills } from "../hooks/useSkills";
import { Modal } from "./Modal";
import { cn } from "../lib/utils";
import type { Agent, Skill } from "../lib/database.types";

interface SkillSelectorModalProps {
  agent: Agent;
  isOpen: boolean;
  onClose: () => void;
  onSave: (skillNames: string[]) => Promise<void>;
  loading?: boolean;
}

export function SkillSelectorModal({
  agent,
  isOpen,
  onClose,
  onSave,
  loading: savingLoading = false,
}: SkillSelectorModalProps) {
  const { data: allSkills, loading: skillsLoading } = useSkills();
  const [selectedSkills, setSelectedSkills] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "enabled" | "system">("all");
  const [error, setError] = useState<string | null>(null);
  
  // Initialize selected skills from agent
  useEffect(() => {
    if (isOpen && agent) {
      setSelectedSkills(new Set(agent.skills || ["mission-control"]));
      setSearchQuery("");
      setError(null);
    }
  }, [agent, isOpen]);
  
  // Filter and search skills
  const filteredSkills = useMemo(() => {
    if (!allSkills) return [];
    
    return allSkills.filter((skill) => {
      // Search filter
      const matchesSearch = searchQuery === "" ||
        skill.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        skill.description?.toLowerCase().includes(searchQuery.toLowerCase());
      
      // Category filter
      const matchesFilter = 
        filter === "all" ||
        (filter === "enabled" && skill.enabled) ||
        (filter === "system" && skill.is_system);
      
      return matchesSearch && matchesFilter;
    });
  }, [allSkills, searchQuery, filter]);
  
  // Group skills by type
  const groupedSkills = useMemo(() => {
    const groups: Record<string, Skill[]> = {
      "Essential": [],
      "Development": [],
      "Communication": [],
      "Research": [],
      "Other": [],
    };
    
    filteredSkills.forEach((skill) => {
      if (["mission-control", "file-management", "shell"].includes(skill.name)) {
        groups["Essential"].push(skill);
      } else if (["github", "code-execution", "docker", "git"].includes(skill.name)) {
        groups["Development"].push(skill);
      } else if (["slack", "telegram", "email"].includes(skill.name)) {
        groups["Communication"].push(skill);
      } else if (["web-search", "browser", "arxiv", "wikipedia"].includes(skill.name)) {
        groups["Research"].push(skill);
      } else {
        groups["Other"].push(skill);
      }
    });
    
    // Remove empty groups
    return Object.fromEntries(
      Object.entries(groups).filter(([_, skills]) => skills.length > 0)
    );
  }, [filteredSkills]);
  
  const toggleSkill = (skillName: string) => {
    setSelectedSkills((prev) => {
      const next = new Set(prev);
      if (next.has(skillName)) {
        // Don't allow removing mission-control
        if (skillName === "mission-control") return prev;
        next.delete(skillName);
      } else {
        next.add(skillName);
      }
      return next;
    });
  };
  
  const handleSelectAll = () => {
    if (!allSkills) return;
    const enabledSkillNames = allSkills
      .filter((s) => s.enabled)
      .map((s) => s.name);
    setSelectedSkills(new Set(enabledSkillNames));
  };
  
  const handleSelectNone = () => {
    // Always keep mission-control
    setSelectedSkills(new Set(["mission-control"]));
  };
  
  const handleSave = async () => {
    setError(null);
    try {
      await onSave(Array.from(selectedSkills));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save skills");
    }
  };
  
  const hasChanges = useMemo(() => {
    const original = new Set(agent?.skills || ["mission-control"]);
    if (original.size !== selectedSkills.size) return true;
    for (const skill of selectedSkills) {
      if (!original.has(skill)) return true;
    }
    return false;
  }, [agent, selectedSkills]);
  
  const loading = skillsLoading || savingLoading;
  
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <span className="text-2xl">{agent.avatar_emoji}</span>
          <span>Configure Skills - {agent.name}</span>
        </div>
      }
      size="lg"
      bodyClassName="p-0"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary"
            disabled={savingLoading}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="btn btn-primary"
            disabled={savingLoading || !hasChanges}
          >
            {savingLoading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Saving...
              </span>
            ) : (
              "Save Skills"
            )}
          </button>
        </>
      }
    >
      {/* Description */}
      <p className="text-sm text-text-muted px-4 pt-4 sm:px-6 sm:pt-6">
        Select which tools and capabilities this agent has access to
      </p>
      
      {/* Search & Filter */}
      <div className="px-4 py-3 sm:px-6 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search skills..."
            className="input w-full pl-10"
            disabled={loading}
          />
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as "all" | "enabled" | "system")}
          className="input w-full sm:w-32"
          disabled={loading}
        >
          <option value="all">All</option>
          <option value="enabled">Enabled</option>
          <option value="system">System</option>
        </select>
      </div>
      
      {/* Quick Actions */}
      <div className="px-4 py-2 sm:px-6 bg-bg-main border-y border-border flex items-center justify-between">
        <span className="text-sm text-text-muted">
          {selectedSkills.size} skill{selectedSkills.size !== 1 ? "s" : ""} selected
        </span>
        <div className="flex gap-2 text-xs">
          <button
            type="button"
            onClick={handleSelectAll}
            className="text-accent-500 hover:text-accent-400 transition-colors"
            disabled={loading}
          >
            Select All
          </button>
          <span className="text-text-muted">|</span>
          <button
            type="button"
            onClick={handleSelectNone}
            className="text-accent-500 hover:text-accent-400 transition-colors"
            disabled={loading}
          >
            Clear
          </button>
        </div>
      </div>
      
      {/* Skills List */}
      <div className="p-4 sm:p-6 max-h-[50vh] overflow-y-auto">
        {/* Error */}
        {error && (
          <div className="toast toast-error mb-4 animate-fade-in">
            <span>{error}</span>
          </div>
        )}
        
        {skillsLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-accent-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : Object.keys(groupedSkills).length === 0 ? (
          <div className="text-center py-12 text-text-muted">
            No skills found matching your search
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(groupedSkills).map(([group, skills]) => (
              <div key={group}>
                <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
                  {group}
                </h3>
                <div className="space-y-2">
                  {skills.map((skill) => (
                    <SkillItem
                      key={skill.id}
                      skill={skill}
                      selected={selectedSkills.has(skill.name)}
                      onToggle={() => toggleSkill(skill.name)}
                      disabled={loading || skill.name === "mission-control"}
                      locked={skill.name === "mission-control"}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

interface SkillItemProps {
  skill: Skill;
  selected: boolean;
  onToggle: () => void;
  disabled?: boolean;
  locked?: boolean;
}

function SkillItem({ skill, selected, onToggle, disabled, locked }: SkillItemProps) {
  const isUnavailable = !skill.enabled;
  
  return (
    <div
      onClick={() => !disabled && !isUnavailable && onToggle()}
      className={cn(
        "flex items-start gap-3 p-3 rounded-lg border transition-all",
        selected
          ? "border-accent-500 bg-accent-500/5"
          : "border-border hover:border-base-500",
        (disabled || isUnavailable) 
          ? "opacity-60 cursor-not-allowed" 
          : "cursor-pointer"
      )}
    >
      {/* Checkbox */}
      <div className="pt-0.5 flex-shrink-0">
        <div
          className={cn(
            "w-5 h-5 rounded border flex items-center justify-center transition-colors",
            selected
              ? "bg-accent-500 border-accent-500 text-white"
              : "border-border bg-bg-main"
          )}
        >
          {selected && <Check className="w-3 h-3" strokeWidth={3} />}
        </div>
      </div>
      
      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-lg">{skill.emoji || "🔧"}</span>
          <span className="font-medium text-text-primary">{skill.name}</span>
          {locked && (
            <span className="inline-flex items-center gap-1 text-xs bg-info-500/10 text-info-500 px-1.5 py-0.5 rounded">
              <Lock className="w-3 h-3" />
              Required
            </span>
          )}
          {skill.is_system && (
            <span className="text-xs bg-base-700 text-text-muted px-1.5 py-0.5 rounded">
              Bundled
            </span>
          )}
          {isUnavailable && (
            <span className="inline-flex items-center gap-1 text-xs bg-warning-500/10 text-warning-500 px-1.5 py-0.5 rounded">
              <AlertTriangle className="w-3 h-3" />
              Unavailable
            </span>
          )}
        </div>
        {skill.description && (
          <p className="text-sm text-text-muted mt-1">
            {skill.description}
          </p>
        )}
        {/* Show missing requirements */}
        {(() => {
          const requires = skill.requires as { bins?: string[]; env?: string[] } | null;
          return requires?.bins && requires.bins.length > 0 && (
            <p className="text-xs text-warning-500 mt-1">
              Missing: {requires.bins.join(", ")}
            </p>
          );
        })()}
      </div>
    </div>
  );
}

export default SkillSelectorModal;
