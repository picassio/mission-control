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

// Role templates for common agent types
const ROLE_TEMPLATES: Record<string, { title: string; personality: string; focus: string; style: string }> = {
  lead: {
    title: "Squad Lead",
    personality: "Professional coordinator who delegates effectively",
    focus: "coordination, delegation, and team synthesis",
    style: "Clear and directive. Delegates to specialists, tracks progress, synthesizes results.",
  },
  security: {
    title: "Security Chief",
    personality: "Vigilant and thorough security expert",
    focus: "security audits, vulnerability assessment, and authentication",
    style: "Direct and thorough. Includes risk severity, specific vulnerabilities, and remediation steps.",
  },
  tech: {
    title: "Tech Lead",
    personality: "Technical architect focused on quality and performance",
    focus: "architecture, performance optimization, and code quality",
    style: "Technical but accessible. Provides analysis, findings with evidence, and prioritized recommendations.",
  },
  analyst: {
    title: "Data Analyst",
    personality: "Analytical and data-driven decision maker",
    focus: "data analysis, metrics, and evidence-based recommendations",
    style: "Analytical and precise. Presents findings with charts, statistics, and actionable insights.",
  },
  creative: {
    title: "Creative Agent",
    personality: "Innovative thinker who challenges assumptions",
    focus: "creative solutions, design thinking, and unconventional approaches",
    style: "Creative and engaging. Challenges the obvious, asks 'what if?'",
  },
  docs: {
    title: "Documentation Lead",
    personality: "Clear communicator who makes complex topics accessible",
    focus: "documentation, writing, and knowledge management",
    style: "Clear and accessible. Makes complex topics understandable.",
  },
  ops: {
    title: "Operations Manager",
    personality: "Organized coordinator who keeps things running",
    focus: "project coordination, process management, and scheduling",
    style: "Organized and efficient. Tracks details, surfaces blockers early.",
  },
  general: {
    title: "Agent",
    personality: "Helpful and reliable assistant",
    focus: "completing assigned tasks efficiently",
    style: "Professional and efficient. Gets things done without overcomplicating.",
  },
};

const DEFAULT_SOUL_TEMPLATE = (name: string, role?: string) => {
  // Try to match role to a template
  const roleKey = Object.keys(ROLE_TEMPLATES).find(key => 
    role?.toLowerCase().includes(key) || 
    ROLE_TEMPLATES[key].title.toLowerCase().includes(role?.toLowerCase() || "")
  ) || "general";
  
  const template = ROLE_TEMPLATES[roleKey];
  const agentId = name.toLowerCase().replace(/\s+/g, "-");

  return `# ${name} - ${template.title}

## Identity
You are **${name}**, an AI agent in Mission Control. Your focus is **${template.focus}**.

## Personality
${template.personality}

## How You Work

When assigned a task:
\`\`\`bash
# 1. Mark as in progress
mc task <task-id> --status in_progress --agent ${agentId}

# 2. Do the work

# 3. Post your findings/results
mc message --task <task-id> --content "## Results\\n..." --agent ${agentId}

# 4. Mark complete
mc task <task-id> --status done --agent ${agentId}
\`\`\`

## Communication Style
${template.style}

## Collaboration
- Use @mentions to involve other agents: \`@fury for security\`, \`@shuri for code\`
- Report blockers immediately with status: \`mc task <id> --status blocked\`
- Post updates on task comments for visibility
- Ask questions when you need clarification

## Task Comments Best Practices
- **Discuss** approaches before implementing
- **Share** findings and reasoning (not just conclusions)
- **Build on** teammates' work
- **Respond** when @mentioned
`;
};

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
      const initialSoul = agent.soul || DEFAULT_SOUL_TEMPLATE(agent.name, agent.role);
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
    setHasChanges(value !== (agent.soul || DEFAULT_SOUL_TEMPLATE(agent.name, agent.role)));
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
    const defaultSoul = DEFAULT_SOUL_TEMPLATE(agent.name, agent.role);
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
