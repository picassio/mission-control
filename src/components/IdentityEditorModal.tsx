/**
 * Identity Editor Modal
 * 
 * Editor for agent IDENTITY.md file.
 * IDENTITY defines the agent's name, creature type, vibe, and emoji.
 * 
 * Uses the base Modal component with mobile slide-up behavior.
 */

import { useState, useEffect, useCallback } from "react";
import { Sparkles } from "lucide-react";
import { Modal } from "./Modal";
import { cn } from "../lib/utils";
import type { Agent } from "../lib/database.types";

interface IdentityEditorModalProps {
  agent: Agent;
  isOpen: boolean;
  onClose: () => void;
  onSave: (identity: IdentityData) => Promise<void>;
  loading?: boolean;
}

export interface IdentityData {
  name: string;
  creature: string;
  vibe: string;
  emoji: string;
  role: string;
}

// Creature presets
const CREATURE_PRESETS = [
  { value: "AI Agent", emoji: "🤖", description: "Standard AI assistant" },
  { value: "AI Coordinator", emoji: "🎯", description: "Team lead and orchestrator" },
  { value: "AI Analyst", emoji: "📊", description: "Data-driven researcher" },
  { value: "AI Guardian", emoji: "🛡️", description: "Security-focused protector" },
  { value: "AI Architect", emoji: "🏗️", description: "System designer and builder" },
  { value: "AI Creative", emoji: "🎨", description: "Innovative problem solver" },
  { value: "AI Scholar", emoji: "📚", description: "Knowledge keeper and teacher" },
  { value: "Digital Entity", emoji: "💫", description: "Abstract digital being" },
  { value: "Code Spirit", emoji: "👻", description: "Ghost in the machine" },
  { value: "Neural Network", emoji: "🧠", description: "Pure intelligence" },
  { value: "Familiar", emoji: "🦊", description: "Loyal companion" },
  { value: "Oracle", emoji: "🔮", description: "Wisdom and foresight" },
];

// Vibe presets
const VIBE_PRESETS = [
  { value: "Professional and efficient", emoji: "💼" },
  { value: "Warm and supportive", emoji: "🤗" },
  { value: "Sharp and direct", emoji: "⚡" },
  { value: "Calm and methodical", emoji: "🧘" },
  { value: "Curious and exploratory", emoji: "🔍" },
  { value: "Creative and playful", emoji: "🎭" },
  { value: "Analytical and precise", emoji: "🎯" },
  { value: "Protective and vigilant", emoji: "🛡️" },
  { value: "Wise and patient", emoji: "🦉" },
  { value: "Energetic and proactive", emoji: "🚀" },
  { value: "Thoughtful and empathetic", emoji: "💭" },
  { value: "Bold and innovative", emoji: "💡" },
];

// Avatar emojis (same as AgentFormModal)
const AVATAR_EMOJIS = [
  "🤖", "🧠", "🎯", "⚡", "🔮", "🦾", "🚀", "💫",
  "🔧", "📊", "🎨", "🔬", "📝", "🛡️", "🌟", "🦊",
  "👻", "🦉", "🎭", "💡", "🔍", "📚", "🏗️", "🧘",
];

export function IdentityEditorModal({
  agent,
  isOpen,
  onClose,
  onSave,
  loading = false,
}: IdentityEditorModalProps) {
  const [name, setName] = useState(agent.name);
  const [creature, setCreature] = useState("AI Agent");
  const [vibe, setVibe] = useState("Professional and efficient");
  const [emoji, setEmoji] = useState(agent.avatar_emoji);
  const [role, setRole] = useState(agent.role);
  const [hasChanges, setHasChanges] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Parse existing identity from metadata or use defaults
  useEffect(() => {
    if (isOpen && agent) {
      setName(agent.name);
      setEmoji(agent.avatar_emoji);
      setRole(agent.role);
      
      // Try to get creature/vibe from metadata
      const metadata = agent.metadata as { creature?: string; vibe?: string } | null;
      setCreature(metadata?.creature || "AI Agent");
      setVibe(metadata?.vibe || "Professional and efficient");
      
      setHasChanges(false);
      setError(null);
    }
  }, [agent, isOpen]);

  const handleChange = useCallback(() => {
    setHasChanges(true);
  }, []);

  const handleSave = useCallback(async () => {
    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        creature,
        vibe,
        emoji,
        role,
      });
      setHasChanges(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save identity");
    }
  }, [name, creature, vibe, emoji, role, onSave, onClose]);

  const handleClose = useCallback(() => {
    if (hasChanges) {
      const confirm = window.confirm("You have unsaved changes. Are you sure you want to close?");
      if (!confirm) return;
    }
    onClose();
  }, [hasChanges, onClose]);

  // Generate preview of IDENTITY.md
  const identityPreview = `# IDENTITY.md - ${name}

- **Name:** ${name}
- **Creature:** ${creature}
- **Vibe:** ${vibe}
- **Emoji:** ${emoji}
- **Role:** ${role}

---

I am ${name}, ${creature.toLowerCase().startsWith("a") ? "an" : "a"} ${creature.toLowerCase()} in the Mission Control system. ${vibe}.`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        <div className="flex items-center gap-2">
          <span className="text-2xl">{emoji}</span>
          <span>Edit Identity - {agent.name}</span>
          {hasChanges && (
            <span className="text-xs bg-warning-500/20 text-warning-500 px-2 py-0.5 rounded">
              Unsaved
            </span>
          )}
        </div>
      }
      size="lg"
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <button
            type="button"
            onClick={handleClose}
            className="btn btn-secondary"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="btn btn-primary"
            disabled={loading || !hasChanges}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Saving...
              </span>
            ) : (
              "Save Identity"
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Error */}
        {error && (
          <div className="toast toast-error animate-fade-in">
            <span>{error}</span>
          </div>
        )}

        {/* Name */}
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1.5">
            Name <span className="text-error-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => { setName(e.target.value); handleChange(); }}
            placeholder="e.g., Jarvis"
            className="input w-full"
            disabled={loading}
          />
        </div>

        {/* Emoji */}
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-2">
            Emoji
          </label>
          <div className="grid grid-cols-12 gap-1.5">
            {AVATAR_EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => { setEmoji(e); handleChange(); }}
                className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center text-lg transition-all",
                  emoji === e
                    ? "bg-accent-500 ring-2 ring-accent-500 ring-offset-2 ring-offset-bg-card"
                    : "bg-bg-main hover:bg-bg-hover"
                )}
                disabled={loading}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        {/* Creature */}
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-2">
            Creature Type
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {CREATURE_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => { setCreature(preset.value); handleChange(); }}
                className={cn(
                  "flex flex-col items-center gap-1 p-2 rounded-lg border text-xs transition-all",
                  creature === preset.value
                    ? "border-accent-500 bg-accent-500/10 text-accent-400"
                    : "border-border hover:border-border-hover hover:bg-bg-hover text-text-muted"
                )}
                disabled={loading}
                title={preset.description}
              >
                <span className="text-lg">{preset.emoji}</span>
                <span className="font-medium text-center leading-tight text-[10px]">{preset.value}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Vibe */}
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-2">
            Vibe / Personality
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {VIBE_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => { setVibe(preset.value); handleChange(); }}
                className={cn(
                  "flex items-center gap-2 p-2 rounded-lg border text-xs transition-all text-left",
                  vibe === preset.value
                    ? "border-accent-500 bg-accent-500/10 text-accent-400"
                    : "border-border hover:border-border-hover hover:bg-bg-hover text-text-muted"
                )}
                disabled={loading}
              >
                <span>{preset.emoji}</span>
                <span className="font-medium">{preset.value}</span>
              </button>
            ))}
          </div>
          <div className="mt-2">
            <input
              type="text"
              value={vibe}
              onChange={(e) => { setVibe(e.target.value); handleChange(); }}
              placeholder="Or type a custom vibe..."
              className="input w-full text-sm"
              disabled={loading}
            />
          </div>
        </div>

        {/* Role */}
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1.5">
            Role
          </label>
          <input
            type="text"
            value={role}
            onChange={(e) => { setRole(e.target.value); handleChange(); }}
            placeholder="e.g., Squad Lead"
            className="input w-full"
            disabled={loading}
          />
        </div>

        {/* Preview */}
        <div className="bg-bg-main rounded-lg p-4 border border-border">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-accent-500" />
            <span className="text-xs text-text-muted uppercase tracking-wider">Identity Preview</span>
          </div>
          <pre className="text-xs text-text-secondary whitespace-pre-wrap font-mono">
            {identityPreview}
          </pre>
        </div>
      </div>
    </Modal>
  );
}

export default IdentityEditorModal;
