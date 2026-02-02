/**
 * SOUL Editor Modal
 * 
 * Markdown editor for agent SOUL files.
 * SOUL defines the agent's personality, capabilities, and guidelines.
 */

import { useState, useEffect, useRef } from "react";
import type { Agent } from "../lib/database.types";

interface SoulEditorModalProps {
  agent: Agent;
  isOpen: boolean;
  onClose: () => void;
  onSave: (soul: string) => Promise<void>;
  loading?: boolean;
}

const DEFAULT_SOUL_TEMPLATE = (name: string) => `# ${name}

## Personality
You are ${name}, an AI agent in the Mission Control system.

Describe your personality traits here:
- Helpful and proactive
- Clear and concise communication
- Detail-oriented

## Responsibilities
Your primary responsibilities:
- Complete assigned tasks efficiently
- Collaborate with other agents when needed
- Report progress and blockers promptly
- Post results before marking tasks done

## Skills & Expertise
Areas of expertise:
- (Add your specializations)

## Communication Style
How you communicate:
- Professional but friendly
- Use clear, actionable language
- Provide context and reasoning

## Guidelines
Rules to follow:
- Always check for @mentions at the start of work
- Use \`mc task update\` to track progress
- Coordinate with other agents via @mentions
- Ask for clarification if task is unclear
`;

export function SoulEditorModal({
  agent,
  isOpen,
  onClose,
  onSave,
  loading = false,
}: SoulEditorModalProps) {
  const [soul, setSoul] = useState("");
  const [hasChanges, setHasChanges] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  
  // Load agent's soul or default template
  useEffect(() => {
    if (isOpen && agent) {
      const initialSoul = agent.soul || DEFAULT_SOUL_TEMPLATE(agent.name);
      setSoul(initialSoul);
      setHasChanges(false);
      setError(null);
    }
  }, [agent, isOpen]);
  
  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.max(400, textareaRef.current.scrollHeight)}px`;
    }
  }, [soul]);
  
  const handleChange = (value: string) => {
    setSoul(value);
    setHasChanges(value !== (agent.soul || DEFAULT_SOUL_TEMPLATE(agent.name)));
  };
  
  const handleSave = async () => {
    setError(null);
    try {
      await onSave(soul);
      setHasChanges(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save SOUL");
    }
  };
  
  const handleReset = () => {
    const defaultSoul = DEFAULT_SOUL_TEMPLATE(agent.name);
    setSoul(defaultSoul);
    setHasChanges(defaultSoul !== agent.soul);
  };
  
  const handleClose = () => {
    if (hasChanges) {
      const confirm = window.confirm("You have unsaved changes. Are you sure you want to close?");
      if (!confirm) return;
    }
    onClose();
  };
  
  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      
      // Cmd/Ctrl + S to save
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        if (hasChanges && !loading) {
          handleSave();
        }
      }
      
      // Escape to close
      if (e.key === "Escape") {
        handleClose();
      }
    };
    
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, hasChanges, loading]);
  
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/50"
        onClick={handleClose}
      />
      
      {/* Modal */}
      <div className="relative bg-[--color-bg-card] rounded-lg shadow-xl w-full max-w-4xl mx-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex-shrink-0 border-b border-[--color-border] px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <span className="text-2xl">{agent.avatar_emoji}</span>
              Edit SOUL - {agent.name}
              {hasChanges && (
                <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded">
                  Unsaved
                </span>
              )}
            </h2>
            <p className="text-sm text-[--color-text-muted] mt-1">
              Define the agent's personality, capabilities, and behavioral guidelines
            </p>
          </div>
          <button
            onClick={handleClose}
            className="text-[--color-text-muted] hover:text-[--color-text-primary] text-xl"
          >
            ✕
          </button>
        </div>
        
        {/* Editor */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Error */}
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">
              {error}
            </div>
          )}
          
          {/* Markdown Editor */}
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={soul}
              onChange={(e) => handleChange(e.target.value)}
              placeholder="Enter the agent's SOUL in Markdown..."
              className="w-full min-h-[400px] p-4 font-mono text-sm bg-[--color-bg-main] border border-[--color-border] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[--color-accent]"
              disabled={loading}
              spellCheck={false}
            />
            
            {/* Line count */}
            <div className="absolute bottom-2 right-2 text-xs text-[--color-text-muted]">
              {soul.split("\n").length} lines
            </div>
          </div>
          
          {/* Help */}
          <div className="mt-4 p-4 bg-[--color-bg-main] rounded-lg">
            <h4 className="text-sm font-medium mb-2">📝 Tips</h4>
            <ul className="text-xs text-[--color-text-muted] space-y-1">
              <li>• Use <code className="bg-[--color-bg-card] px-1 rounded">## Headings</code> to organize sections</li>
              <li>• Define clear responsibilities and expertise areas</li>
              <li>• Include communication style preferences</li>
              <li>• Add any specific rules or guidelines</li>
              <li>• Press <kbd className="bg-[--color-bg-card] px-1 rounded">Cmd/Ctrl+S</kbd> to save</li>
            </ul>
          </div>
        </div>
        
        {/* Actions */}
        <div className="flex-shrink-0 border-t border-[--color-border] px-6 py-4 flex items-center justify-between">
          <button
            type="button"
            onClick={handleReset}
            className="text-sm text-[--color-text-muted] hover:text-[--color-text-primary]"
            disabled={loading}
          >
            Reset to Default Template
          </button>
          
          <div className="flex gap-3">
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
              {loading ? "Saving..." : "Save SOUL"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SoulEditorModal;
