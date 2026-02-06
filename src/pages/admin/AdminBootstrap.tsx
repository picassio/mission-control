/**
 * Admin Bootstrap Files - Edit shared agent configuration files
 * 
 * Manages the markdown files that define agent behavior:
 * - TOOLS.md - CLI commands and best practices
 * - HEARTBEAT.md - Wake-up protocol and checklist
 * - AGENTS.md - Team info and collaboration guidelines
 * - MEMORY.md - Memory management guidelines
 * - USER.md - User profile and preferences
 */

import { useState, useEffect, useCallback } from "react";
import { 
  FileText, 
  Save, 
  RefreshCw, 
  AlertCircle,
  CheckCircle,
  Wrench,
  Heart,
  Users,
  Brain,
  User,
  Eye,
  Edit3
} from "lucide-react";
import { AdminLayout } from "./AdminLayout";
import { useToast } from "../../components/Toast";
import { supabase } from "../../lib/supabase";

// Bootstrap file definitions
const BOOTSTRAP_FILES = [
  {
    id: "TOOLS",
    name: "TOOLS.md",
    title: "Tool Guidelines",
    description: "CLI commands, shell quoting rules, and best practices",
    icon: Wrench,
    color: "text-blue-400",
    bgColor: "bg-blue-500/10",
  },
  {
    id: "HEARTBEAT",
    name: "HEARTBEAT.md", 
    title: "Heartbeat Protocol",
    description: "Wake-up checklist, task workflow, and collaboration patterns",
    icon: Heart,
    color: "text-red-400",
    bgColor: "bg-red-500/10",
  },
  {
    id: "AGENTS",
    name: "AGENTS.md",
    title: "Agent Guidelines",
    description: "Team info, specialties, and how to work together",
    icon: Users,
    color: "text-green-400",
    bgColor: "bg-green-500/10",
  },
  {
    id: "MEMORY",
    name: "MEMORY.md",
    title: "Memory Guidelines",
    description: "Long-term memory management and knowledge retention",
    icon: Brain,
    color: "text-purple-400",
    bgColor: "bg-purple-500/10",
  },
  {
    id: "USER",
    name: "USER.md",
    title: "User Profile",
    description: "User preferences, communication style, and context",
    icon: User,
    color: "text-amber-400",
    bgColor: "bg-amber-500/10",
  },
];

interface FileState {
  content: string;
  originalContent: string;
  loading: boolean;
  saving: boolean;
  error: string | null;
  lastSaved: Date | null;
}

const API_URL = import.meta.env.VITE_AGENT_API_URL || "http://localhost:3002";

export function AdminBootstrap() {
  const toast = useToast();
  const [selectedFile, setSelectedFile] = useState(BOOTSTRAP_FILES[0]);
  const [fileStates, setFileStates] = useState<Record<string, FileState>>({});
  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");

  // Get auth header from Supabase session
  const getAuthHeaders = useCallback(async () => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      headers["Authorization"] = `Bearer ${session.access_token}`;
    }
    return headers;
  }, []);

  // Load file content
  const loadFile = useCallback(async (fileId: string) => {
    const file = BOOTSTRAP_FILES.find(f => f.id === fileId);
    if (!file) return;

    setFileStates(prev => ({
      ...prev,
      [fileId]: {
        ...prev[fileId],
        loading: true,
        error: null,
      }
    }));

    try {
      const headers = await getAuthHeaders();
      const response = await fetch(`${API_URL}/api/bootstrap/${file.name}`, {
        headers,
      });

      if (!response.ok) {
        throw new Error(`Failed to load ${file.name}`);
      }

      const data = await response.json();
      setFileStates(prev => ({
        ...prev,
        [fileId]: {
          content: data.content || "",
          originalContent: data.content || "",
          loading: false,
          saving: false,
          error: null,
          lastSaved: data.lastModified ? new Date(data.lastModified) : null,
        }
      }));
    } catch (err) {
      setFileStates(prev => ({
        ...prev,
        [fileId]: {
          ...prev[fileId],
          loading: false,
          error: (err as Error).message,
        }
      }));
    }
  }, [getAuthHeaders]);

  // Save file content
  const saveFile = async (fileId: string) => {
    const file = BOOTSTRAP_FILES.find(f => f.id === fileId);
    const state = fileStates[fileId];
    if (!file || !state) return;

    setFileStates(prev => ({
      ...prev,
      [fileId]: { ...prev[fileId], saving: true, error: null }
    }));

    try {
      const headers = await getAuthHeaders();
      const response = await fetch(`${API_URL}/api/bootstrap/${file.name}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({ content: state.content }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || `Failed to save ${file.name}`);
      }

      setFileStates(prev => ({
        ...prev,
        [fileId]: {
          ...prev[fileId],
          originalContent: state.content,
          saving: false,
          lastSaved: new Date(),
        }
      }));

      toast.success("File Saved", `${file.name} has been updated`);
    } catch (err) {
      setFileStates(prev => ({
        ...prev,
        [fileId]: {
          ...prev[fileId],
          saving: false,
          error: (err as Error).message,
        }
      }));
      toast.error("Save Failed", (err as Error).message);
    }
  };

  // Load selected file when it changes
  useEffect(() => {
    if (selectedFile && !fileStates[selectedFile.id]?.content && !fileStates[selectedFile.id]?.loading) {
      loadFile(selectedFile.id);
    }
  }, [selectedFile, fileStates, loadFile]);

  const currentState = fileStates[selectedFile.id] || {
    content: "",
    originalContent: "",
    loading: true,
    saving: false,
    error: null,
    lastSaved: null,
  };

  const hasChanges = currentState.content !== currentState.originalContent;

  return (
    <AdminLayout
      title="Bootstrap Files"
      description="Configure shared agent behavior and guidelines"
      icon={<FileText className="w-6 h-6 text-accent-400" />}
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => loadFile(selectedFile.id)}
            disabled={currentState.loading}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-base-800 text-base-300 hover:bg-base-700 hover:text-base-100 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${currentState.loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Reload</span>
          </button>
          <button
            onClick={() => saveFile(selectedFile.id)}
            disabled={currentState.saving || !hasChanges}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent-500 text-white hover:bg-accent-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {currentState.saving ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>Save</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col lg:flex-row gap-6">
        {/* File Selector */}
        <div className="lg:w-72 flex-shrink-0">
          <div className="bg-base-900 rounded-xl border border-base-800 p-4">
            <h3 className="text-sm font-semibold text-base-300 uppercase tracking-wider mb-4">
              Files
            </h3>
            <div className="space-y-2">
              {BOOTSTRAP_FILES.map((file) => {
                const Icon = file.icon;
                const isSelected = selectedFile.id === file.id;
                const state = fileStates[file.id];
                const fileHasChanges = state && state.content !== state.originalContent;

                return (
                  <button
                    key={file.id}
                    onClick={() => setSelectedFile(file)}
                    className={`w-full flex items-start gap-3 p-3 rounded-lg text-left transition-all ${
                      isSelected
                        ? "bg-accent-500/20 border border-accent-500/50"
                        : "hover:bg-base-800 border border-transparent"
                    }`}
                  >
                    <div className={`p-2 rounded-lg ${file.bgColor}`}>
                      <Icon className={`w-4 h-4 ${file.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`font-medium truncate ${isSelected ? "text-accent-300" : "text-base-200"}`}>
                          {file.title}
                        </span>
                        {fileHasChanges && (
                          <span className="w-2 h-2 rounded-full bg-amber-500" title="Unsaved changes" />
                        )}
                      </div>
                      <p className="text-xs text-base-500 truncate mt-0.5">
                        {file.name}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Info Card */}
          <div className="mt-4 bg-base-900 rounded-xl border border-base-800 p-4">
            <h3 className="text-sm font-semibold text-base-300 uppercase tracking-wider mb-3">
              About Bootstrap Files
            </h3>
            <p className="text-sm text-base-400 leading-relaxed">
              These files are loaded by OpenClaw when agents start. They define 
              behavior, commands, and collaboration patterns shared across all agents.
            </p>
            <p className="text-sm text-base-500 mt-3">
              Changes affect all agents immediately after save.
            </p>
          </div>
        </div>

        {/* Editor */}
        <div className="flex-1 min-w-0">
          <div className="bg-base-900 rounded-xl border border-base-800 overflow-hidden">
            {/* Editor Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-base-800">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${selectedFile.bgColor}`}>
                  <selectedFile.icon className={`w-4 h-4 ${selectedFile.color}`} />
                </div>
                <div>
                  <h2 className="font-semibold text-base-100">{selectedFile.title}</h2>
                  <p className="text-xs text-base-500">{selectedFile.description}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {/* Status indicator */}
                {currentState.lastSaved && (
                  <span className="text-xs text-base-500 hidden sm:inline">
                    Last saved: {currentState.lastSaved.toLocaleTimeString()}
                  </span>
                )}
                {hasChanges && (
                  <span className="flex items-center gap-1 text-xs text-amber-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    Unsaved
                  </span>
                )}
                {/* View toggle */}
                <div className="flex items-center bg-base-800 rounded-lg p-1">
                  <button
                    onClick={() => setViewMode("edit")}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium transition-colors ${
                      viewMode === "edit"
                        ? "bg-base-700 text-base-100"
                        : "text-base-400 hover:text-base-200"
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    onClick={() => setViewMode("preview")}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium transition-colors ${
                      viewMode === "preview"
                        ? "bg-base-700 text-base-100"
                        : "text-base-400 hover:text-base-200"
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Preview
                  </button>
                </div>
              </div>
            </div>

            {/* Editor Content */}
            <div className="relative">
              {currentState.loading ? (
                <div className="flex items-center justify-center h-96">
                  <RefreshCw className="w-6 h-6 text-base-500 animate-spin" />
                </div>
              ) : currentState.error ? (
                <div className="flex flex-col items-center justify-center h-96 text-center p-6">
                  <AlertCircle className="w-10 h-10 text-red-400 mb-3" />
                  <p className="text-base-300 font-medium">Failed to load file</p>
                  <p className="text-sm text-base-500 mt-1">{currentState.error}</p>
                  <button
                    onClick={() => loadFile(selectedFile.id)}
                    className="mt-4 px-4 py-2 bg-base-800 text-base-300 rounded-lg hover:bg-base-700 transition-colors"
                  >
                    Try Again
                  </button>
                </div>
              ) : viewMode === "edit" ? (
                <textarea
                  value={currentState.content}
                  onChange={(e) => {
                    setFileStates(prev => ({
                      ...prev,
                      [selectedFile.id]: {
                        ...prev[selectedFile.id],
                        content: e.target.value,
                      }
                    }));
                  }}
                  className="w-full h-[600px] p-4 bg-base-950 text-base-200 font-mono text-sm resize-none focus:outline-none"
                  placeholder="File content..."
                  spellCheck={false}
                />
              ) : (
                <div className="h-[600px] overflow-auto p-6 prose prose-invert prose-sm max-w-none">
                  <MarkdownPreview content={currentState.content} />
                </div>
              )}
            </div>
          </div>

          {/* Help Text */}
          <div className="mt-4 flex items-start gap-3 p-4 bg-base-900/50 rounded-lg border border-base-800">
            <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-base-400">
              <p className="font-medium text-base-300 mb-1">Markdown Supported</p>
              <p>
                Use headings, lists, code blocks, and tables. Changes are applied to all 
                agents when saved. Use the Preview tab to see how it will render.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

// Simple markdown preview component
function MarkdownPreview({ content }: { content: string }) {
  // Basic markdown to HTML conversion
  const html = content
    // Headers
    .replace(/^### (.*$)/gim, '<h3 class="text-lg font-semibold text-base-200 mt-6 mb-2">$1</h3>')
    .replace(/^## (.*$)/gim, '<h2 class="text-xl font-semibold text-base-100 mt-8 mb-3">$1</h2>')
    .replace(/^# (.*$)/gim, '<h1 class="text-2xl font-bold text-base-100 mt-8 mb-4">$1</h1>')
    // Bold and italic
    .replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.*?)\*\*/g, '<strong class="text-base-200">$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    // Code blocks
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="bg-base-950 rounded-lg p-4 my-4 overflow-x-auto"><code class="text-sm text-green-400">$2</code></pre>')
    // Inline code
    .replace(/`([^`]+)`/g, '<code class="bg-base-800 px-1.5 py-0.5 rounded text-accent-400 text-sm">$1</code>')
    // Lists
    .replace(/^\- (.*$)/gim, '<li class="text-base-300 ml-4">$1</li>')
    .replace(/^\d+\. (.*$)/gim, '<li class="text-base-300 ml-4 list-decimal">$1</li>')
    // Links
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="text-accent-400 hover:underline" target="_blank">$1</a>')
    // Tables (basic)
    .replace(/\|(.+)\|/g, (match) => {
      const cells = match.split('|').filter(c => c.trim());
      if (cells.every(c => c.trim().match(/^-+$/))) {
        return ''; // Skip separator row
      }
      const cellHtml = cells.map(c => `<td class="border border-base-700 px-3 py-2">${c.trim()}</td>`).join('');
      return `<tr>${cellHtml}</tr>`;
    })
    // Paragraphs
    .replace(/\n\n/g, '</p><p class="text-base-300 my-4">')
    // Line breaks
    .replace(/\n/g, '<br />');

  return (
    <div 
      className="text-base-300"
      dangerouslySetInnerHTML={{ __html: `<p class="text-base-300">${html}</p>` }} 
    />
  );
}

export default AdminBootstrap;
