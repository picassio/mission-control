/**
 * Skill Selector Modal
 * 
 * Select which skills an agent has access to.
 * Skills are synced from OpenClaw.
 */

import { useState, useEffect, useMemo } from "react";
import { useSkills } from "../hooks/useSkills";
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
  
  if (!isOpen) return null;
  
  const loading = skillsLoading || savingLoading;
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="relative bg-[--color-bg-card] rounded-lg shadow-xl w-full max-w-2xl mx-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex-shrink-0 border-b border-[--color-border] px-6 py-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <span className="text-2xl">{agent.avatar_emoji}</span>
            Configure Skills - {agent.name}
          </h2>
          <p className="text-sm text-[--color-text-muted] mt-1">
            Select which tools and capabilities this agent has access to
          </p>
        </div>
        
        {/* Search & Filter */}
        <div className="flex-shrink-0 px-6 py-3 border-b border-[--color-border] flex gap-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search skills..."
            className="input flex-1"
            disabled={loading}
          />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as "all" | "enabled" | "system")}
            className="input w-32"
            disabled={loading}
          >
            <option value="all">All</option>
            <option value="enabled">Enabled</option>
            <option value="system">System</option>
          </select>
        </div>
        
        {/* Quick Actions */}
        <div className="flex-shrink-0 px-6 py-2 bg-[--color-bg-main] border-b border-[--color-border] flex items-center justify-between">
          <span className="text-sm text-[--color-text-muted]">
            {selectedSkills.size} skill{selectedSkills.size !== 1 ? "s" : ""} selected
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSelectAll}
              className="text-xs text-[--color-accent] hover:underline"
              disabled={loading}
            >
              Select All Enabled
            </button>
            <span className="text-[--color-text-muted]">|</span>
            <button
              type="button"
              onClick={handleSelectNone}
              className="text-xs text-[--color-accent] hover:underline"
              disabled={loading}
            >
              Select None
            </button>
          </div>
        </div>
        
        {/* Skills List */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Error */}
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">
              {error}
            </div>
          )}
          
          {skillsLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[--color-accent]" />
            </div>
          ) : Object.keys(groupedSkills).length === 0 ? (
            <div className="text-center py-12 text-[--color-text-muted]">
              No skills found matching your search
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(groupedSkills).map(([group, skills]) => (
                <div key={group}>
                  <h3 className="text-sm font-medium text-[--color-text-muted] uppercase mb-2">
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
        
        {/* Actions */}
        <div className="flex-shrink-0 border-t border-[--color-border] px-6 py-4 flex items-center justify-end gap-3">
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
            {savingLoading ? "Saving..." : "Save Skills"}
          </button>
        </div>
      </div>
    </div>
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
      className={`flex items-start gap-3 p-3 rounded-lg border transition-all cursor-pointer ${
        selected
          ? "border-[--color-accent] bg-[--color-accent]/5"
          : "border-[--color-border] hover:border-[--color-text-muted]"
      } ${(disabled || isUnavailable) ? "opacity-60 cursor-not-allowed" : ""}`}
    >
      {/* Checkbox */}
      <div className="pt-0.5">
        <div
          className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
            selected
              ? "bg-[--color-accent] border-[--color-accent] text-white"
              : "border-[--color-border]"
          }`}
        >
          {selected && "✓"}
        </div>
      </div>
      
      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-lg">{skill.emoji || "🔧"}</span>
          <span className="font-medium">{skill.name}</span>
          {locked && (
            <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
              Required
            </span>
          )}
          {skill.is_system && (
            <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
              Bundled
            </span>
          )}
          {isUnavailable && (
            <span className="text-xs bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded">
              Unavailable
            </span>
          )}
        </div>
        {skill.description && (
          <p className="text-sm text-[--color-text-muted] mt-1">
            {skill.description}
          </p>
        )}
        {/* Show missing requirements */}
        {(() => {
          const requires = skill.requires as { bins?: string[]; env?: string[] } | null;
          return requires?.bins && requires.bins.length > 0 && (
            <p className="text-xs text-yellow-600 mt-1">
              Missing: {requires.bins.join(", ")}
            </p>
          );
        })()}
      </div>
    </div>
  );
}

export default SkillSelectorModal;
