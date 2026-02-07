/**
 * Agent Create/Edit Modal
 * 
 * Form for creating new agents or editing existing ones.
 * Syncs with OpenClaw via the agent-api-server.
 * 
 * Uses the base Modal component with mobile slide-up behavior.
 */

import { useState, useEffect } from "react";
import { Check } from "lucide-react";
import { Modal } from "./Modal";
import { Toggle } from "./Toggle";
import { SearchableDropdown, type DropdownOption } from "./SearchableDropdown";
import { cn } from "../lib/utils";
import type { Agent, CreateAgentInput, UpdateAgentInput } from "../lib/database.types";

interface AgentFormModalProps {
  agent?: Agent | null; // null = create mode, Agent = edit mode
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: CreateAgentInput | UpdateAgentInput) => Promise<void>;
  loading?: boolean;
}

// Time constants


// Luminance coefficients (ITU-R BT.601)
const LUMA_R = 0.299;
const LUMA_G = 0.587;
const LUMA_B = 0.114;
const MAX_CHANNEL = 255;

const AVAILABLE_MODELS: DropdownOption<string>[] = [
  { value: "kimi-coding/k2p5", label: "Kimi Coding K2P5" },
  { value: "anthropic/claude-sonnet-4-20250514", label: "Claude Sonnet 4" },
  { value: "anthropic/claude-3-5-sonnet-20241022", label: "Claude 3.5 Sonnet" },
  { value: "openai/gpt-4o", label: "GPT-4o" },
  { value: "openai/gpt-4o-mini", label: "GPT-4o Mini" },
  { value: "google/gemini-2.0-flash", label: "Gemini 2.0 Flash" },
];

const AVATAR_EMOJIS = [
  "🤖", "🧠", "🎯", "⚡", "🔮", "🦾", "🚀", "💫",
  "🔧", "📊", "🎨", "🔬", "📝", "🛡️", "🌟", "🦊",
];

const PRESET_COLORS = [
  { hex: "#6366f1", name: "Indigo" },
  { hex: "#8b5cf6", name: "Violet" },
  { hex: "#ec4899", name: "Pink" },
  { hex: "#ef4444", name: "Red" },
  { hex: "#f97316", name: "Orange" },
  { hex: "#eab308", name: "Yellow" },
  { hex: "#22c55e", name: "Green" },
  { hex: "#14b8a6", name: "Teal" },
  { hex: "#06b6d4", name: "Cyan" },
  { hex: "#3b82f6", name: "Blue" },
  { hex: "#6b7280", name: "Gray" },
  { hex: "#1f2937", name: "Slate" },
];

// Role presets for quick agent creation
const ROLE_PRESETS = [
  { role: "Squad Lead", emoji: "🎯", description: "Coordinates team, delegates tasks, synthesizes results" },
  { role: "Tech Lead", emoji: "🧬", description: "Architecture, performance optimization, code quality" },
  { role: "Security Chief", emoji: "🛡️", description: "Security audits, vulnerability assessment, auth" },
  { role: "Data Analyst", emoji: "📊", description: "Metrics, analytics, evidence-based recommendations" },
  { role: "Operations Manager", emoji: "📋", description: "Project coordination, scheduling, process management" },
  { role: "Creative Director", emoji: "🎭", description: "Design, UX, creative solutions" },
  { role: "Documentation Lead", emoji: "✍️", description: "Technical writing, knowledge management" },
  { role: "Integration Specialist", emoji: "🔮", description: "APIs, migrations, system integrations" },
  { role: "General Assistant", emoji: "🤖", description: "Research, implementation, general tasks" },
];

export function AgentFormModal({
  agent,
  isOpen,
  onClose,
  onSave,
  loading = false,
}: AgentFormModalProps) {
  const isEditMode = Boolean(agent);
  
  // Form state
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [description, setDescription] = useState("");
  const [avatarEmoji, setAvatarEmoji] = useState("🤖");
  const [color, setColor] = useState("#6366f1");
  const [primaryModel, setPrimaryModel] = useState("kimi-coding/k2p5");
  const [isDefault, setIsDefault] = useState(false);
  const [cronEnabled, setCronEnabled] = useState(false);
  const [cronSchedule, setCronSchedule] = useState("0,30 * * * *");
  const [cronMessage, setCronMessage] = useState("Check Mission Control for new tasks and updates.");
  
  const [error, setError] = useState<string | null>(null);
  
  // Reset form when agent changes
  useEffect(() => {
    if (agent) {
      setName(agent.name);
      setRole(agent.role);
      setDescription(agent.description || "");
      setAvatarEmoji(agent.avatar_emoji);
      setColor(agent.color);
      const modelConfig = agent.model_config as { primary?: string } | null;
      setPrimaryModel(modelConfig?.primary || "kimi-coding/k2p5");
      setIsDefault(agent.is_default || false);
      const meta = agent.metadata as { cron?: { schedule: string; message: string } } | null;
      if (meta?.cron?.schedule) {
        setCronEnabled(true);
        setCronSchedule(meta.cron.schedule);
        setCronMessage(meta.cron.message || "Check Mission Control for new tasks and updates.");
      } else {
        setCronEnabled(false);
        setCronSchedule("0,30 * * * *");
        setCronMessage("Check Mission Control for new tasks and updates.");
      }
    } else {
      // Reset to defaults for create mode
      setName("");
      setRole("");
      setDescription("");
      setAvatarEmoji("🤖");
      setColor(PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)].hex);
      setPrimaryModel("kimi-coding/k2p5");
      setIsDefault(false);
      setCronEnabled(false);
      setCronSchedule("0,30 * * * *");
      setCronMessage("Check Mission Control for new tasks and updates.");
    }
    setError(null);
  }, [agent, isOpen]);
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    // Validation
    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    if (!role.trim()) {
      setError("Role is required");
      return;
    }
    
    const cronConfig = cronEnabled && cronSchedule.trim()
      ? { schedule: cronSchedule.trim(), message: cronMessage.trim() }
      : null;

    const data: CreateAgentInput | UpdateAgentInput = {
      name: name.trim(),
      role: role.trim(),
      description: description.trim() || `${name.trim()} - AI Agent`,
      avatar_emoji: avatarEmoji,
      color,
      model_config: { primary: primaryModel },
      is_default: isDefault,
      metadata: { cron: cronConfig },
    } as CreateAgentInput | UpdateAgentInput;
    
    try {
      await onSave(data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save agent");
    }
  };

  // Check if color is light for contrast
  const isLightColor = (hex: string): boolean => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const luminance = (LUMA_R * r + LUMA_G * g + LUMA_B * b) / MAX_CHANNEL;
    return luminance > 0.5;
  };
  
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditMode ? `Edit ${agent?.name}` : "Create New Agent"}
      size="lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="agent-form"
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Saving...
              </span>
            ) : (
              isEditMode ? "Save Changes" : "Create Agent"
            )}
          </button>
        </>
      }
    >
      <form id="agent-form" onSubmit={handleSubmit} className="space-y-5">
        {/* Error */}
        {error && (
          <div className="toast toast-error">
            <span>{error}</span>
          </div>
        )}

        {/* Role Presets - Only show in create mode */}
        {!isEditMode && (
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">
              Quick Start - Choose a Role
            </label>
            <div className="grid grid-cols-3 gap-2">
              {ROLE_PRESETS.map((preset) => (
                <button
                  key={preset.role}
                  type="button"
                  onClick={() => {
                    setRole(preset.role);
                    setAvatarEmoji(preset.emoji);
                    setDescription(preset.description);
                  }}
                  className={cn(
                    "flex flex-col items-center gap-1 p-2 rounded-lg border text-xs transition-all",
                    role === preset.role
                      ? "border-accent-500 bg-accent-500/10 text-accent-400"
                      : "border-border hover:border-border-hover hover:bg-bg-hover text-text-muted"
                  )}
                  disabled={loading}
                >
                  <span className="text-lg">{preset.emoji}</span>
                  <span className="font-medium text-center leading-tight">{preset.role}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-text-muted mt-2">
              Select a preset to auto-fill role, emoji, and description
            </p>
          </div>
        )}
        
        {/* Name & Role */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              Name <span className="text-error-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Jarvis"
              className="input w-full"
              disabled={loading}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              Role <span className="text-error-500">*</span>
            </label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g., Lead Coordinator"
              className="input w-full"
              disabled={loading}
            />
          </div>
        </div>
        
        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1.5">
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief description of the agent's purpose..."
            rows={2}
            className="input w-full resize-none"
            disabled={loading}
          />
        </div>
        
        {/* Avatar & Color */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {/* Avatar */}
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">
              Avatar
            </label>
            <div className="grid grid-cols-8 gap-1.5">
              {AVATAR_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setAvatarEmoji(emoji)}
                  className={cn(
                    "w-9 h-9 rounded-lg flex items-center justify-center text-lg transition-all",
                    avatarEmoji === emoji
                      ? "bg-accent-500 ring-2 ring-accent-500 ring-offset-2 ring-offset-bg-card"
                      : "bg-bg-main hover:bg-bg-hover"
                  )}
                  disabled={loading}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
          
          {/* Color */}
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-2">
              Color
            </label>
            <div className="grid grid-cols-6 gap-1.5">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setColor(c.hex)}
                  title={c.name}
                  className={cn(
                    "w-8 h-8 rounded-full transition-all relative",
                    color === c.hex
                      ? "ring-2 ring-accent-500 ring-offset-2 ring-offset-bg-card scale-110"
                      : "hover:scale-110"
                  )}
                  style={{ backgroundColor: c.hex }}
                  disabled={loading}
                >
                  {color === c.hex && (
                    <Check 
                      className={cn(
                        "w-4 h-4 absolute inset-0 m-auto",
                        isLightColor(c.hex) ? "text-gray-900" : "text-white"
                      )}
                      strokeWidth={3}
                    />
                  )}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-8 h-8 rounded cursor-pointer border-0"
                disabled={loading}
              />
              <span className="text-xs text-text-muted font-mono">{color}</span>
            </div>
          </div>
        </div>
        
        {/* Model Configuration */}
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1.5">
            Primary Model
          </label>
          <SearchableDropdown
            value={primaryModel}
            onChange={setPrimaryModel}
            options={AVAILABLE_MODELS}
            placeholder="Select a model..."
            searchPlaceholder="Search models..."
          />
          <p className="text-xs text-text-muted mt-1.5">
            The AI model this agent will use for processing tasks
          </p>
        </div>
        

        
        {/* Cron Schedule */}
        <div>
          <Toggle
            id="cronEnabled"
            checked={cronEnabled}
            onChange={setCronEnabled}
            disabled={loading}
            label="Scheduled Heartbeat"
            description="Periodically wake this agent on a cron schedule (synced to OpenClaw)"
          />
          {cronEnabled && (
            <div className="mt-3 space-y-3 pl-1">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">
                  Cron Schedule
                </label>
                <input
                  type="text"
                  value={cronSchedule}
                  onChange={(e) => setCronSchedule(e.target.value)}
                  placeholder="0,30 * * * *"
                  className="w-full px-3 py-2 bg-bg-input border border-border rounded-lg text-text-primary placeholder-text-muted text-sm font-mono focus:outline-none focus:ring-2 focus:ring-accent/50 focus:border-accent"
                  disabled={loading}
                />
                <p className="text-xs text-text-muted mt-1">
                  5-field cron expression. Examples: <code className="text-text-secondary">0,30 * * * *</code> (every 30 min), <code className="text-text-secondary">*/15 * * * *</code> (every 15 min)
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">
                  Heartbeat Message
                </label>
                <textarea
                  value={cronMessage}
                  onChange={(e) => setCronMessage(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 bg-bg-input border border-border rounded-lg text-text-primary placeholder-text-muted text-sm focus:outline-none focus:ring-2 focus:ring-accent/50 focus:border-accent resize-none"
                  disabled={loading}
                />
              </div>
            </div>
          )}
        </div>
        
        {/* Default Agent Toggle */}
        <Toggle
          id="isDefault"
          checked={isDefault}
          onChange={setIsDefault}
          disabled={loading}
          label="Default Agent"
          description="Receives tasks without explicit assignment"
        />
        
        {/* Preview Card */}
        <div className="bg-bg-main rounded-lg p-4 border border-border">
          <p className="text-xs text-text-muted uppercase tracking-wider mb-3">Preview</p>
          <div className="flex items-center gap-3">
            <div 
              className="w-12 h-12 rounded-full flex items-center justify-center text-2xl"
              style={{ backgroundColor: color + "30" }}
            >
              {avatarEmoji}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-text-primary truncate">
                {name || "Agent Name"}
              </h3>
              <p className="text-sm text-text-muted truncate">
                {role || "Role"}
              </p>
            </div>
            {isDefault && (
              <span className="badge badge-lead flex-shrink-0">
                ⭐ DEFAULT
              </span>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}

export default AgentFormModal;
