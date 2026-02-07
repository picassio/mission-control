/**
 * Rich Text Editor Component
 * 
 * Built on TipTap with:
 * - Markdown shortcuts (# for headings, - for lists, etc.)
 * - Toolbar with formatting buttons
 * - Task lists support
 * - Link support
 * - Full keyboard accessibility
 */

import { useCallback, useEffect, type KeyboardEvent } from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { cn } from "../lib/utils";
import {
  Bold,
  Italic,
  Strikethrough,
  Code,
  List,
  ListOrdered,
  CheckSquare,
  Link as LinkIcon,
  Heading1,
  Heading2,
  Quote,
  Minus,
  Undo,
  Redo,
  RemoveFormatting,
} from "lucide-react";

// ============================================
// Types
// ============================================

interface RichTextEditorProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  editable?: boolean;
  autoFocus?: boolean;
  minHeight?: string;
  maxHeight?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
}

interface ToolbarButtonProps {
  onClick: () => void;
  isActive?: boolean;
  disabled?: boolean;
  title: string;
  ariaLabel: string;
  children: React.ReactNode;
}

// ============================================
// Toolbar Button
// ============================================

function ToolbarButton({
  onClick,
  isActive,
  disabled,
  title,
  ariaLabel,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
      aria-pressed={isActive}
      className={cn(
        "p-1.5 rounded-md transition-colors",
        "focus:outline-none focus-ring",
        isActive
          ? "bg-accent-500/20 text-accent-400"
          : "text-text-muted hover:text-text-primary hover:bg-bg-hover",
        disabled && "opacity-50 cursor-not-allowed"
      )}
    >
      {children}
    </button>
  );
}

// ============================================
// Toolbar Separator
// ============================================

function ToolbarSeparator() {
  return <div className="w-px h-5 bg-border mx-1" aria-hidden="true" />;
}

// ============================================
// Editor Toolbar
// ============================================

interface EditorToolbarProps {
  editor: Editor | null;
}

function EditorToolbar({ editor }: EditorToolbarProps) {
  const addLink = useCallback(() => {
    if (!editor) return;
    const previousUrl = editor.getAttributes("link").href;
    const url = window.prompt("Enter URL:", previousUrl || "https://");

    if (url === null) return;

    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }

    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }, [editor]);

  if (!editor) return null;

  return (
    <div
      className="flex flex-wrap items-center gap-0.5 p-2 border-b border-border bg-bg-muted/50 rounded-t-lg"
      role="toolbar"
      aria-label="Text formatting"
    >
      {/* Undo/Redo */}
      <ToolbarButton
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editor.can().undo()}
        title="Undo (Ctrl+Z)"
        ariaLabel="Undo"
      >
        <Undo className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editor.can().redo()}
        title="Redo (Ctrl+Y)"
        ariaLabel="Redo"
      >
        <Redo className="w-4 h-4" />
      </ToolbarButton>

      <ToolbarSeparator />

      {/* Headings */}
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        isActive={editor.isActive("heading", { level: 1 })}
        title="Heading 1 (Ctrl+Alt+1)"
        ariaLabel="Heading level 1"
      >
        <Heading1 className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        isActive={editor.isActive("heading", { level: 2 })}
        title="Heading 2 (Ctrl+Alt+2)"
        ariaLabel="Heading level 2"
      >
        <Heading2 className="w-4 h-4" />
      </ToolbarButton>

      <ToolbarSeparator />

      {/* Text Formatting */}
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBold().run()}
        isActive={editor.isActive("bold")}
        title="Bold (Ctrl+B)"
        ariaLabel="Bold"
      >
        <Bold className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleItalic().run()}
        isActive={editor.isActive("italic")}
        title="Italic (Ctrl+I)"
        ariaLabel="Italic"
      >
        <Italic className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleStrike().run()}
        isActive={editor.isActive("strike")}
        title="Strikethrough"
        ariaLabel="Strikethrough"
      >
        <Strikethrough className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleCode().run()}
        isActive={editor.isActive("code")}
        title="Inline code (Ctrl+E)"
        ariaLabel="Inline code"
      >
        <Code className="w-4 h-4" />
      </ToolbarButton>

      <ToolbarSeparator />

      {/* Lists */}
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        isActive={editor.isActive("bulletList")}
        title="Bullet list"
        ariaLabel="Bullet list"
      >
        <List className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        isActive={editor.isActive("orderedList")}
        title="Numbered list"
        ariaLabel="Numbered list"
      >
        <ListOrdered className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleTaskList().run()}
        isActive={editor.isActive("taskList")}
        title="Task list"
        ariaLabel="Task list"
      >
        <CheckSquare className="w-4 h-4" />
      </ToolbarButton>

      <ToolbarSeparator />

      {/* Block Elements */}
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        isActive={editor.isActive("blockquote")}
        title="Blockquote"
        ariaLabel="Blockquote"
      >
        <Quote className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
        title="Horizontal rule"
        ariaLabel="Horizontal rule"
      >
        <Minus className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton
        onClick={addLink}
        isActive={editor.isActive("link")}
        title="Add link (Ctrl+K)"
        ariaLabel="Add link"
      >
        <LinkIcon className="w-4 h-4" />
      </ToolbarButton>

      <ToolbarSeparator />

      {/* Clear Formatting */}
      <ToolbarButton
        onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
        title="Clear formatting"
        ariaLabel="Clear all formatting"
      >
        <RemoveFormatting className="w-4 h-4" />
      </ToolbarButton>
    </div>
  );
}

// ============================================
// Main Editor Component
// ============================================

export function RichTextEditor({
  value = "",
  onChange,
  placeholder = "Write something...",
  className,
  editable = true,
  autoFocus = false,
  minHeight = "120px",
  maxHeight = "400px",
  ariaLabel = "Rich text editor",
  ariaDescribedBy,
}: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
      }),
      Placeholder.configure({
        placeholder,
        emptyEditorClass: "is-editor-empty",
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "text-accent-400 underline hover:text-accent-300",
        },
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
    ],
    content: value,
    editable,
    autofocus: autoFocus,
    onUpdate: ({ editor }) => {
      onChange?.(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: "prose prose-invert prose-sm max-w-none focus:outline-none",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": ariaLabel,
        ...(ariaDescribedBy && { "aria-describedby": ariaDescribedBy }),
      },
    },
  });

  // Update content when value prop changes externally
  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value);
    }
  }, [value, editor]);

  // Handle keyboard navigation for accessibility
  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      // Allow Escape to blur the editor
      if (e.key === "Escape") {
        editor?.commands.blur();
      }
    },
    [editor]
  );

  return (
    <div
      className={cn(
        "border border-border rounded-lg overflow-hidden transition-colors",
        "focus-within:border-accent-500 focus-within:ring-1 focus-within:ring-accent-500/20",
        !editable && "opacity-60",
        className
      )}
      onKeyDown={handleKeyDown}
    >
      {editable && <EditorToolbar editor={editor} />}
      <div
        className="px-3 py-2 overflow-y-auto"
        style={{ minHeight, maxHeight }}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

// ============================================
// Read-only Viewer Component
// ============================================

interface RichTextViewerProps {
  content: string;
  className?: string;
}

export function RichTextViewer({ content, className }: RichTextViewerProps) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({
        openOnClick: true,
        HTMLAttributes: {
          class: "text-accent-400 underline hover:text-accent-300",
          target: "_blank",
          rel: "noopener noreferrer",
        },
      }),
      TaskList,
      TaskItem,
    ],
    content,
    editable: false,
    editorProps: {
      attributes: {
        class: "prose prose-invert prose-sm max-w-none",
      },
    },
  });

  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content);
    }
  }, [content, editor]);

  return (
    <div className={cn("rich-text-content", className)}>
      <EditorContent editor={editor} />
    </div>
  );
}

// ============================================
// Exports
// ============================================

export default RichTextEditor;
