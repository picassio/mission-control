/**
 * Agent Create/Edit Modal
 * 
 * Form for creating new agents or editing existing ones.
 * Syncs with OpenClaw via the agent-api-server.
 */

import { useState, useEffect } from "react";
import type { Agent, CreateAgentInput, UpdateAgentInput } from "../lib/database.types";

interface AgentFormModalProps {
  agent?: Agent | null; // null = create mode, Agent = edit mode
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: CreateAgentInput | UpdateAgentInput) => Promise<void>;
  loading?: boolean;
}

const AVAILABLE_MODELS = [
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
  "#6366f1", "#8b5cf6", "#ec4899", "#ef4444",
  "#f97316", "#eab308", "#22c55e", "#14b8a6",
  "#06b6d4", "#3b82f6", "#6b7280", "#1f2937",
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
  const [heartbeatInterval, setHeartbeatInterval] = useState(15);
  const [isDefault, setIsDefault] = useState(false);
  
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
      setHeartbeatInterval(Math.round((agent.heartbeat_interval || 900) / 60));
      setIsDefault(agent.is_default || false);
    } else {
      // Reset to defaults for create mode
      setName("");
      setRole("");
      setDescription("");
      setAvatarEmoji("🤖");
      setColor(PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)]);
      setPrimaryModel("kimi-coding/k2p5");
      setHeartbeatInterval(15);
      setIsDefault(false);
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
    
    const data: CreateAgentInput | UpdateAgentInput = {
      name: name.trim(),
      role: role.trim(),
      description: description.trim() || `${name.trim()} - AI Agent`,
      avatar_emoji: avatarEmoji,
      color,
      model_config: { primary: primaryModel },
      heartbeat_interval: heartbeatInterval * 60, // Convert to seconds
      is_default: isDefault,
    };
    
    try {
      await onSave(data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save agent");
    }
  };
  
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="relative bg-[--color-bg-card] rounded-lg shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-[--color-bg-card] border-b border-[--color-border] px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">
            {isEditMode ? `Edit ${agent?.name}` : "Create New Agent"}
          </h2>
          <button
            onClick={onClose}
            className="text-[--color-text-muted] hover:text-[--color-text-primary] text-xl"
          >
            ✕
          </button>
        </div>
        
        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Error */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">
              {error}
            </div>
          )}
          
          {/* Name & Role */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Name *</label>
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
              <label className="block text-sm font-medium mb-1">Role *</label>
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
            <label className="block text-sm font-medium mb-1">Description</label>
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
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Avatar</label>
              <div className="flex flex-wrap gap-2">
                {AVATAR_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setAvatarEmoji(emoji)}
                    className={`w-10 h-10 rounded-lg flex items-center justify-center text-xl transition-all ${
                      avatarEmoji === emoji
                        ? "bg-[--color-accent] ring-2 ring-[--color-accent] ring-offset-2"
                        : "bg-[--color-bg-main] hover:bg-[--color-border]"
                    }`}
                    disabled={loading}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Color</label>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-8 h-8 rounded-full transition-all ${
                      color === c
                        ? "ring-2 ring-[--color-accent] ring-offset-2"
                        : "hover:scale-110"
                    }`}
                    style={{ backgroundColor: c }}
                    disabled={loading}
                  />
                ))}
              </div>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="mt-2 w-full h-8 rounded cursor-pointer"
                disabled={loading}
              />
            </div>
          </div>
          
          {/* Model Configuration */}
          <div>
            <label className="block text-sm font-medium mb-1">Primary Model</label>
            <select
              value={primaryModel}
              onChange={(e) => setPrimaryModel(e.target.value)}
              className="input w-full"
              disabled={loading}
            >
              {AVAILABLE_MODELS.map((model) => (
                <option key={model.value} value={model.value}>
                  {model.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-[--color-text-muted] mt-1">
              The AI model this agent will use for processing tasks
            </p>
          </div>
          
          {/* Heartbeat Interval */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Heartbeat Interval: {heartbeatInterval} minutes
            </label>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={heartbeatInterval}
              onChange={(e) => setHeartbeatInterval(Number(e.target.value))}
              className="w-full"
              disabled={loading}
            />
            <p className="text-xs text-[--color-text-muted] mt-1">
              How often the agent checks for new tasks (instant triggers still work)
            </p>
          </div>
          
          {/* Default Agent */}
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="isDefault"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="w-4 h-4 rounded border-[--color-border]"
              disabled={loading}
            />
            <label htmlFor="isDefault" className="text-sm">
              Set as default agent
              <span className="text-[--color-text-muted] ml-1">
                (receives tasks without explicit assignment)
              </span>
            </label>
          </div>
          
          {/* Preview */}
          <div className="bg-[--color-bg-main] rounded-lg p-4">
            <p className="text-xs text-[--color-text-muted] uppercase mb-2">Preview</p>
            <div className="flex items-center gap-3">
              <div 
                className="w-12 h-12 rounded-full flex items-center justify-center text-2xl"
                style={{ backgroundColor: color + "30" }}
              >
                {avatarEmoji}
              </div>
              <div>
                <h3 className="font-semibold">{name || "Agent Name"}</h3>
                <p className="text-sm text-[--color-text-muted]">{role || "Role"}</p>
              </div>
              {isDefault && (
                <span className="ml-auto px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded">
                  ⭐ DEFAULT
                </span>
              )}
            </div>
          </div>
          
          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary flex-1"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary flex-1"
              disabled={loading}
            >
              {loading ? "Saving..." : isEditMode ? "Save Changes" : "Create Agent"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AgentFormModal;
