import { useState, useCallback, useRef, useEffect } from "react";
import type { Agent } from "../lib/database.types";

interface AgentsSidebarProps {
  agents: Agent[];
  onAgentSelect?: (agent: Agent) => void;
}

// Status text mapping
const STATUS_TEXT = {
  active: "WORKING",
  blocked: "BLOCKED",
  idle: "STANDBY",
  offline: "OFFLINE",
} as const;

// Level badge configuration
const LEVEL_BADGES = {
  lead: { label: "LEAD", className: "bg-[--color-badge-lead-bg] text-[--color-badge-lead-text]" },
  specialist: { label: "SPC", className: "bg-[--color-badge-spc-bg] text-[--color-badge-spc-text]" },
  intern: { label: "INT", className: "bg-[--color-badge-int-bg] text-[--color-badge-int-text]" },
} as const;

const HEARTBEAT_TIMEOUT_MS = 20 * 60 * 1000; // 20 minutes

export function AgentsSidebar({ agents, onAgentSelect }: AgentsSidebarProps) {
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const listRef = useRef<HTMLDivElement>(null);

  const handleAgentClick = (agent: Agent) => {
    setSelectedAgentId(agent.id);
    onAgentSelect?.(agent);
  };

  const getAgentStatus = (agent: Agent): "active" | "blocked" | "idle" | "offline" => {
    if (agent.status === "active") return "active";
    if (agent.status === "blocked") return "blocked";
    if (agent.status === "offline") return "offline";
    // Check recent heartbeat
    if (agent.last_heartbeat && Date.now() - new Date(agent.last_heartbeat).getTime() < HEARTBEAT_TIMEOUT_MS) {
      return "active";
    }
    return "idle";
  };

  const getStatusStyles = (status: "active" | "blocked" | "idle" | "offline") => {
    const styles = {
      active: { text: "text-[--color-status-working]", dot: "bg-[--color-status-working]" },
      blocked: { text: "text-[--color-status-blocked]", dot: "bg-[--color-status-blocked]" },
      idle: { text: "text-[--color-status-standby]", dot: "bg-[--color-status-standby]" },
      offline: { text: "text-[--color-text-muted]", dot: "bg-[--color-text-muted]" },
    };
    return styles[status];
  };

  // Filter agents by search query
  const filteredAgents = agents.filter((agent) =>
    searchQuery === "" ||
    agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    agent.role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedIndex((i) => Math.min(i + 1, filteredAgents.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && focusedIndex >= 0) {
      e.preventDefault();
      handleAgentClick(filteredAgents[focusedIndex]);
    }
  }, [filteredAgents, focusedIndex]);

  // Reset focus when search changes
  useEffect(() => {
    setFocusedIndex(-1);
  }, [searchQuery]);

  return (
    <aside
      id="agents-sidebar"
      className="sidebar flex flex-col h-screen"
      style={{ width: "var(--spacing-sidebar-width)" }}
      role="complementary"
      aria-label="Agents list"
    >
      {/* Sidebar Header */}
      <div className="p-4 border-b border-[--color-border]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[--color-accent-primary] to-[--color-accent-secondary] flex items-center justify-center shadow-lg" style={{ boxShadow: '0 0 20px rgba(0,240,255,0.3)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-[--color-bg-main]">
              <circle cx="12" cy="12" r="10"/>
              <circle cx="12" cy="12" r="3"/>
              <path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>
            </svg>
          </div>
          <div>
            <div className="logo-text text-sm">MISSION</div>
            <div className="text-[10px] font-mono text-[--color-text-muted] tracking-widest">CONTROL</div>
          </div>
        </div>
      </div>

      {/* Agents Header */}
      <div className="px-4 py-3 flex items-center justify-between border-b border-[--color-border]">
        <span className="tactical-label" id="agents-list-label">
          AGENTS
        </span>
        <span className="kanban-column-count" aria-label={`${agents.length} total agents`}>
          {agents.length}
        </span>
      </div>

      {/* Search Input */}
      <div className="px-3 py-3">
        <div className="relative">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[--color-text-muted]"
          >
            <circle cx="11" cy="11" r="8"/>
            <path d="m21 21-4.35-4.35"/>
          </svg>
          <input
            type="search"
            placeholder="Search agents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className="input pl-9 py-2 text-sm"
            aria-label="Search agents by name or role"
          />
        </div>
      </div>

      {/* Agents List */}
      <div 
        ref={listRef}
        className="flex-1 overflow-y-auto px-2 space-y-1"
        role="listbox"
        aria-labelledby="agents-list-label"
        aria-activedescendant={focusedIndex >= 0 ? `agent-${filteredAgents[focusedIndex]?.id}` : undefined}
      >
        {filteredAgents.length === 0 ? (
          <div className="text-center py-8 text-[--color-text-sidebar-muted] text-sm">
            No agents found
          </div>
        ) : (
          filteredAgents.map((agent, index) => {
            const status = getAgentStatus(agent);
            const statusStyles = getStatusStyles(status);
            const levelBadge = LEVEL_BADGES[agent.level];

            return (
              <AgentListItem
                key={agent.id}
                agent={agent}
                status={status}
                statusStyles={statusStyles}
                levelBadge={levelBadge}
                isSelected={selectedAgentId === agent.id}
                isFocused={focusedIndex === index}
                onClick={() => handleAgentClick(agent)}
              />
            );
          })
        )}
      </div>
    </aside>
  );
}

interface AgentListItemProps {
  agent: Agent;
  status: "active" | "blocked" | "idle" | "offline";
  statusStyles: { text: string; dot: string };
  levelBadge: { label: string; className: string };
  isSelected?: boolean;
  isFocused?: boolean;
  onClick?: () => void;
}

function AgentListItem({ agent, status, statusStyles, levelBadge, isSelected, isFocused, onClick }: AgentListItemProps) {
  return (
    <button
      id={`agent-${agent.id}`}
      onClick={onClick}
      role="option"
      aria-selected={isSelected}
      aria-label={`${agent.name}, ${agent.role}, status: ${STATUS_TEXT[status]}`}
      className={`agent-item w-full flex items-center gap-3 px-3 py-3 cursor-pointer text-left ${
        isSelected ? "selected" : ""
      } ${isFocused ? "bg-[--color-bg-hover] ring-2 ring-[--color-accent-primary]" : ""}`}
    >
      {/* Avatar with status ring */}
      <div className="relative">
        <div
          className="w-10 h-10 rounded-lg bg-[--color-bg-muted] flex items-center justify-center text-xl border border-[--color-border]"
          aria-hidden="true"
        >
          {agent.avatar_emoji}
        </div>
        {/* Status indicator */}
        <div
          className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[--color-bg-sidebar] ${statusStyles.dot}`}
          aria-hidden="true"
        />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-[--color-text-sidebar] font-semibold text-[13px] truncate">
            {agent.name}
          </span>
          <span
            className={`tag text-[8px] px-1.5 py-0.5 ${levelBadge.className}`}
            aria-label={`Level: ${levelBadge.label}`}
          >
            {levelBadge.label}
          </span>
        </div>
        <div className="text-[--color-text-muted] text-xs font-mono truncate">{agent.role}</div>
        <div className="flex items-center gap-1.5 mt-1">
          <span className={`mono text-[10px] font-semibold tracking-wider ${statusStyles.text}`}>
            {STATUS_TEXT[status]}
          </span>
        </div>
      </div>
    </button>
  );
}
