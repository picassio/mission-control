/**
 * MentionInput - Textarea with @mention autocomplete
 *
 * When user types @, shows a dropdown of agents to mention.
 */

import { useState, useRef, useEffect, useCallback } from "react";
import { useAgents } from "../hooks";
import type { Agent } from "../lib/database.types";

interface MentionInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  rows?: number;
  className?: string;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
}

export function MentionInput({
  value,
  onChange,
  placeholder,
  disabled,
  rows = 2,
  className = "",
  onKeyDown,
}: MentionInputProps) {
  const { data: agents } = useAgents();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [showMentions, setShowMentions] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionStartIndex, setMentionStartIndex] = useState(-1);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });

  // Filter agents based on query
  const filteredAgents = (agents || []).filter((agent) =>
    agent.name.toLowerCase().includes(mentionQuery.toLowerCase()),
  );

  // Calculate dropdown position
  const updateDropdownPosition = useCallback(() => {
    if (!textareaRef.current || mentionStartIndex < 0) return;

    const textarea = textareaRef.current;

    // Create a hidden div to measure text position
    const mirror = document.createElement("div");
    const style = window.getComputedStyle(textarea);

    mirror.style.cssText = `
      position: absolute;
      visibility: hidden;
      white-space: pre-wrap;
      word-wrap: break-word;
      width: ${textarea.clientWidth}px;
      font-family: ${style.fontFamily};
      font-size: ${style.fontSize};
      line-height: ${style.lineHeight};
      padding: ${style.padding};
    `;

    // Get text up to cursor
    const textBeforeCursor = value.substring(0, mentionStartIndex);
    mirror.textContent = textBeforeCursor;

    // Add a span for the @ position
    const span = document.createElement("span");
    span.textContent = "@";
    mirror.appendChild(span);

    document.body.appendChild(mirror);

    // const rect = textarea.getBoundingClientRect();
    const spanRect = span.getBoundingClientRect();
    const mirrorRect = mirror.getBoundingClientRect();

    // Calculate position relative to textarea
    const left = spanRect.left - mirrorRect.left;
    const top = spanRect.top - mirrorRect.top + parseInt(style.lineHeight);

    document.body.removeChild(mirror);

    setDropdownPosition({
      top: Math.min(top, textarea.clientHeight - 10),
      left: Math.min(left, textarea.clientWidth - 200),
    });
  }, [value, mentionStartIndex]);

  // Handle input change
  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    const cursorPos = e.target.selectionStart;

    onChange(newValue);

    // Check if we should show mention dropdown
    const textBeforeCursor = newValue.substring(0, cursorPos);
    const lastAtIndex = textBeforeCursor.lastIndexOf("@");

    if (lastAtIndex >= 0) {
      const textAfterAt = textBeforeCursor.substring(lastAtIndex + 1);

      // Check if there's a space before @ (or @ is at start)
      const charBeforeAt = lastAtIndex > 0 ? newValue[lastAtIndex - 1] : " ";

      // Show dropdown if @ is after space/newline and no space after @
      if (
        (charBeforeAt === " " || charBeforeAt === "\n" || lastAtIndex === 0) &&
        !textAfterAt.includes(" ") &&
        !textAfterAt.includes("\n")
      ) {
        setShowMentions(true);
        setMentionQuery(textAfterAt);
        setMentionStartIndex(lastAtIndex);
        setSelectedIndex(0);
        return;
      }
    }

    setShowMentions(false);
  };

  // Update dropdown position when showing
  useEffect(() => {
    if (showMentions) {
      updateDropdownPosition();
    }
  }, [showMentions, updateDropdownPosition]);

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showMentions && filteredAgents.length > 0) {
      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((prev) =>
            prev < filteredAgents.length - 1 ? prev + 1 : 0,
          );
          return;
        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((prev) =>
            prev > 0 ? prev - 1 : filteredAgents.length - 1,
          );
          return;
        case "Enter":
        case "Tab":
          e.preventDefault();
          insertMention(filteredAgents[selectedIndex]);
          return;
        case "Escape":
          e.preventDefault();
          setShowMentions(false);
          return;
      }
    }

    // Pass through to parent handler
    onKeyDown?.(e);
  };

  // Insert selected mention
  const insertMention = (agent: Agent) => {
    if (mentionStartIndex < 0) return;

    const beforeMention = value.substring(0, mentionStartIndex);
    const afterMention = value.substring(
      mentionStartIndex + 1 + mentionQuery.length,
    );

    const newValue = `${beforeMention}@${agent.name} ${afterMention}`;
    onChange(newValue);
    setShowMentions(false);

    // Focus and set cursor position after mention
    setTimeout(() => {
      if (textareaRef.current) {
        const newCursorPos = mentionStartIndex + agent.name.length + 2;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
      }
    }, 0);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        textareaRef.current &&
        !textareaRef.current.contains(e.target as Node)
      ) {
        setShowMentions(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        rows={rows}
        className={className}
      />

      {/* Mention Dropdown */}
      {showMentions && filteredAgents.length > 0 && (
        <div
          ref={dropdownRef}
          className="absolute z-50 bg-[--color-bg-card] border border-[--color-border] rounded-lg shadow-lg overflow-hidden min-w-[200px] max-h-[200px] overflow-y-auto"
          style={{
            top: `${dropdownPosition.top}px`,
            left: `${dropdownPosition.left}px`,
          }}
        >
          {filteredAgents.map((agent, index) => (
            <button
              key={agent.id}
              type="button"
              onClick={() => insertMention(agent)}
              onMouseEnter={() => setSelectedIndex(index)}
              className={`w-full px-3 py-2 flex items-center gap-2 text-left text-sm transition-colors ${
                index === selectedIndex
                  ? "bg-[--color-accent-primary] text-white"
                  : "hover:bg-[--color-bg-hover]"
              }`}
            >
              <span className="text-lg">{agent.avatar_emoji}</span>
              <span className="font-medium">{agent.name}</span>
              <span
                className={`text-xs ${
                  index === selectedIndex
                    ? "text-white/70"
                    : "text-[--color-text-muted]"
                }`}
              >
                {agent.role}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* No results */}
      {showMentions && filteredAgents.length === 0 && mentionQuery && (
        <div
          ref={dropdownRef}
          className="absolute z-50 bg-[--color-bg-card] border border-[--color-border] rounded-lg shadow-lg p-3 text-sm text-[--color-text-muted]"
          style={{
            top: `${dropdownPosition.top}px`,
            left: `${dropdownPosition.left}px`,
          }}
        >
          No agents found matching &quot;{mentionQuery}&quot;
        </div>
      )}
    </div>
  );
}

export default MentionInput;
