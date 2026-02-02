import { useState, useEffect } from "react";
import { useToast } from "./Toast";
import type { TaskPriority } from "../lib/database.types";

interface TaskTemplate {
  id: string;
  name: string;
  title: string;
  description: string;
  priority: TaskPriority;
  tags: string[];
  icon: string;
}

// Built-in templates
const DEFAULT_TEMPLATES: TaskTemplate[] = [
  {
    id: "bug-fix",
    name: "Bug Fix",
    title: "Fix: ",
    description:
      "## Problem\n\n## Expected Behavior\n\n## Steps to Reproduce\n\n## Solution\n",
    priority: "high",
    tags: ["bug", "fix"],
    icon: "🐛",
  },
  {
    id: "feature",
    name: "New Feature",
    title: "Feature: ",
    description:
      "## Overview\n\n## Requirements\n\n## Acceptance Criteria\n\n## Technical Notes\n",
    priority: "medium",
    tags: ["feature", "enhancement"],
    icon: "✨",
  },
  {
    id: "research",
    name: "Research",
    title: "Research: ",
    description:
      "## Objective\n\n## Key Questions\n\n## Resources\n\n## Findings\n",
    priority: "medium",
    tags: ["research", "analysis"],
    icon: "🔍",
  },
  {
    id: "documentation",
    name: "Documentation",
    title: "Docs: ",
    description:
      "## What needs documentation\n\n## Target audience\n\n## Outline\n",
    priority: "low",
    tags: ["docs", "documentation"],
    icon: "📝",
  },
  {
    id: "security",
    name: "Security Issue",
    title: "Security: ",
    description:
      "## Vulnerability\n\n## Impact\n\n## Mitigation\n\n## Timeline\n",
    priority: "urgent",
    tags: ["security", "urgent"],
    icon: "🔒",
  },
  {
    id: "refactor",
    name: "Refactor",
    title: "Refactor: ",
    description:
      "## Current State\n\n## Proposed Changes\n\n## Benefits\n\n## Risk Assessment\n",
    priority: "medium",
    tags: ["refactor", "tech-debt"],
    icon: "🔧",
  },
];

const STORAGE_KEY = "mission-control-task-templates";

interface TaskTemplatesProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTemplate: (
    template: Omit<TaskTemplate, "id" | "name" | "icon">,
  ) => void;
}

export function TaskTemplates({
  isOpen,
  onClose,
  onSelectTemplate,
}: TaskTemplatesProps) {
  const [templates, setTemplates] = useState<TaskTemplate[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const toast = useToast();

  // Load templates from localStorage
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const custom = JSON.parse(stored) as TaskTemplate[];
        setTemplates([...DEFAULT_TEMPLATES, ...custom]);
      } catch {
        setTemplates(DEFAULT_TEMPLATES);
      }
    } else {
      setTemplates(DEFAULT_TEMPLATES);
    }
  }, []);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [isOpen, onClose]);

  const handleSelectTemplate = (template: TaskTemplate) => {
    onSelectTemplate({
      title: template.title,
      description: template.description,
      priority: template.priority,
      tags: template.tags,
    });
    onClose();
  };

  const handleSaveCustomTemplate = (template: Omit<TaskTemplate, "id">) => {
    const newTemplate: TaskTemplate = {
      ...template,
      id: `custom-${Date.now()}`,
    };

    const stored = localStorage.getItem(STORAGE_KEY);
    const custom = stored ? JSON.parse(stored) : [];
    custom.push(newTemplate);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(custom));

    setTemplates([...DEFAULT_TEMPLATES, ...custom]);
    setShowCreateForm(false);
    toast.success("Template saved", `"${template.name}" is now available`);
  };

  const handleDeleteTemplate = (templateId: string) => {
    if (templateId.startsWith("custom-")) {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const custom = JSON.parse(stored).filter(
          (t: TaskTemplate) => t.id !== templateId,
        );
        localStorage.setItem(STORAGE_KEY, JSON.stringify(custom));
        setTemplates([...DEFAULT_TEMPLATES, ...custom]);
        toast.success("Template deleted");
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[80vh] bg-[--color-bg-card] border border-[--color-border] rounded-xl shadow-2xl overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[--color-border]">
          <div>
            <h2 className="text-lg font-semibold text-[--color-text-primary]">
              Task Templates
            </h2>
            <p className="text-sm text-[--color-text-muted]">
              Start with a template to save time
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-[--color-bg-muted] rounded-lg transition-colors"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {showCreateForm ? (
            <CreateTemplateForm
              onSave={handleSaveCustomTemplate}
              onCancel={() => setShowCreateForm(false)}
            />
          ) : (
            <>
              {/* Template Grid */}
              <div className="grid grid-cols-2 gap-3">
                {templates.map((template) => (
                  <TemplateCard
                    key={template.id}
                    template={template}
                    onSelect={() => handleSelectTemplate(template)}
                    onDelete={
                      template.id.startsWith("custom-")
                        ? () => handleDeleteTemplate(template.id)
                        : undefined
                    }
                  />
                ))}
              </div>

              {/* Create Custom */}
              <button
                onClick={() => setShowCreateForm(true)}
                className="w-full mt-4 p-4 border-2 border-dashed border-[--color-border] rounded-lg text-[--color-text-muted] hover:border-[--color-accent-primary] hover:text-[--color-accent-primary] transition-colors"
              >
                + Create Custom Template
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface TemplateCardProps {
  template: TaskTemplate;
  onSelect: () => void;
  onDelete?: () => void;
}

function TemplateCard({ template, onSelect, onDelete }: TemplateCardProps) {
  const priorityColors: Record<TaskPriority, string> = {
    urgent: "text-red-400",
    high: "text-orange-400",
    medium: "text-cyan-400",
    low: "text-gray-400",
  };

  return (
    <div
      className="relative group p-4 bg-[--color-bg-muted] hover:bg-[--color-bg-hover] border border-[--color-border] rounded-lg cursor-pointer transition-colors"
      onClick={onSelect}
    >
      <div className="flex items-start gap-3">
        <span className="text-2xl">{template.icon}</span>
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-[--color-text-primary]">
            {template.name}
          </h3>
          <div className="flex items-center gap-2 mt-1">
            <span className={`text-xs ${priorityColors[template.priority]}`}>
              {template.priority.toUpperCase()}
            </span>
            <span className="text-xs text-[--color-text-muted]">
              {template.tags.length} tags
            </span>
          </div>
        </div>
      </div>

      {/* Delete button for custom templates */}
      {onDelete && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="absolute top-2 right-2 p-1 opacity-0 group-hover:opacity-100 hover:bg-red-500/20 rounded transition-all"
          title="Delete template"
        >
          <svg
            className="w-4 h-4 text-red-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
            />
          </svg>
        </button>
      )}
    </div>
  );
}

interface CreateTemplateFormProps {
  onSave: (template: Omit<TaskTemplate, "id">) => void;
  onCancel: () => void;
}

function CreateTemplateForm({ onSave, onCancel }: CreateTemplateFormProps) {
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [tags, setTags] = useState("");
  const [icon, setIcon] = useState("📋");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    onSave({
      name: name.trim(),
      title: title.trim(),
      description: description.trim(),
      priority,
      tags: tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      icon,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center gap-4">
        <div>
          <label className="block text-xs text-[--color-text-muted] mb-1">
            Icon
          </label>
          <input
            type="text"
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            className="w-16 p-2 text-center text-2xl bg-[--color-bg-muted] border border-[--color-border] rounded-lg"
            maxLength={2}
          />
        </div>
        <div className="flex-1">
          <label className="block text-xs text-[--color-text-muted] mb-1">
            Template Name *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Sprint Task"
            className="w-full p-2 bg-[--color-bg-muted] border border-[--color-border] rounded-lg focus:border-[--color-accent-primary] focus:outline-none"
            required
          />
        </div>
      </div>

      <div>
        <label className="block text-xs text-[--color-text-muted] mb-1">
          Title Prefix
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g., Sprint: "
          className="w-full p-2 bg-[--color-bg-muted] border border-[--color-border] rounded-lg focus:border-[--color-accent-primary] focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs text-[--color-text-muted] mb-1">
          Description Template
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Use markdown..."
          rows={4}
          className="w-full p-2 bg-[--color-bg-muted] border border-[--color-border] rounded-lg focus:border-[--color-accent-primary] focus:outline-none resize-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-[--color-text-muted] mb-1">
            Priority
          </label>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            className="w-full p-2 bg-[--color-bg-muted] border border-[--color-border] rounded-lg focus:border-[--color-accent-primary] focus:outline-none"
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-[--color-text-muted] mb-1">
            Tags (comma-separated)
          </label>
          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="bug, fix, urgent"
            className="w-full p-2 bg-[--color-bg-muted] border border-[--color-border] rounded-lg focus:border-[--color-accent-primary] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm text-[--color-text-secondary] hover:text-[--color-text-primary] transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!name.trim()}
          className="px-4 py-2 text-sm bg-[--color-accent-primary] text-[--color-bg-main] rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          Save Template
        </button>
      </div>
    </form>
  );
}
