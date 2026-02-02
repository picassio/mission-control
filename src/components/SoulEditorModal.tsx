/**
 * SOUL Editor Modal
 * 
 * Markdown editor for agent SOUL files.
 * SOUL defines the agent's personality, capabilities, and guidelines.
 * 
 * Uses the base Modal component with mobile slide-up behavior.
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { RotateCcw, Info } from "lucide-react";
import { Modal } from "./Modal";
import { cn } from "../lib/utils";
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
      textareaRef.current.style.height = `${Math.max(300, textareaRef.current.scrollHeight)}px`;
    }
  }, [soul]);
  
  const handleChange = (value: string) => {
    setSoul(value);
    setHasChanges(value !== (agent.soul || DEFAULT_SOUL_TEMPLATE(agent.name)));
  };
  
  const handleSave = useCallback(async () => {
    setError(null);
    try {
      await onSave(soul);
      setHasChanges(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save SOUL");
    }
  }, [soul, onSave, onClose]);
  
  const handleReset = () => {
    const defaultSoul = DEFAULT_SOUL_TEMPLATE(agent.name);
    setSoul(defaultSoul);
    setHasChanges(defaultSoul !== agent.soul);
  };
  
  const handleClose = useCallback(() => {
    if (hasChanges) {
      const confirm = window.confirm("You have unsaved changes. Are you sure you want to close?");
      if (!confirm) return;
    }
    onClose();
  }, [hasChanges, onClose]);
  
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
    };
    
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, hasChanges, loading, handleSave]);
  
  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        <div className="flex items-center gap-2">
          <span className="text-2xl">{agent.avatar_emoji}</span>
          <span>Edit SOUL - {agent.name}</span>
          {hasChanges && (
            <span className="text-xs bg-warning-500/20 text-warning-500 px-2 py-0.5 rounded">
              Unsaved
            </span>
          )}
        </div>
      }
      size="xl"
      bodyClassName="p-0"
      footer={
        <div className="flex items-center justify-between w-full">
          <button
            type="button"
            onClick={handleReset}
            className="btn btn-ghost text-sm flex items-center gap-2"
            disabled={loading}
          >
            <RotateCcw className="w-4 h-4" />
            Reset to Template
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
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  Saving...
                </span>
              ) : (
                "Save SOUL"
              )}
            </button>
          </div>
        </div>
      }
    >
      <div className="p-4 sm:p-6">
        {/* Description */}
        <p className="text-sm text-text-muted mb-4">
          Define the agent&apos;s personality, capabilities, and behavioral guidelines
        </p>
        
        {/* Error */}
        {error && (
          <div className="toast toast-error mb-4 animate-fade-in">
            <span>{error}</span>
          </div>
        )}
        
        {/* Markdown Editor */}
        <div className="relative">
          <textarea
            ref={textareaRef}
            value={soul}
            onChange={(e) => handleChange(e.target.value)}
            placeholder="Enter the agent's SOUL in Markdown..."
            className={cn(
              "w-full min-h-[300px] p-4 font-mono text-sm rounded-lg resize-none",
              "bg-bg-main border border-border",
              "focus:outline-none focus:ring-2 focus:ring-accent-500 focus:border-transparent",
              "transition-shadow"
            )}
            disabled={loading}
            spellCheck={false}
          />
          
          {/* Line count & shortcuts */}
          <div className="absolute bottom-2 right-2 flex items-center gap-3 text-xs text-text-muted">
            <span className="kbd">⌘S</span>
            <span>{soul.split("\n").length} lines</span>
          </div>
        </div>
        
        {/* Help */}
        <div className="mt-4 p-4 bg-bg-main rounded-lg border border-border-subtle">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-info-500 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-medium text-text-primary mb-2">Tips for writing SOUL</h4>
              <ul className="text-xs text-text-muted space-y-1">
                <li>• Use <code className="bg-bg-card px-1 rounded">## Headings</code> to organize sections</li>
                <li>• Define clear responsibilities and expertise areas</li>
                <li>• Include communication style preferences</li>
                <li>• Add any specific rules or guidelines</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default SoulEditorModal;
