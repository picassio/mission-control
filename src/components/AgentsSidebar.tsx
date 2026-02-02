import { useState, useCallback, useRef, useEffect } from "react";
import type { Agent } from "../lib/database.types";

interface AgentsSidebarProps {
  agents: Agent[];
  onAgentSelect?: (agent: Agent) => void;
}

// Status text mapping
const STATUS_TEXT = {
  active: "Online",
  blocked: "Blocked",
  idle: "Standby",
  offline: "Offline",
} as const;

// Level badge configuration
const LEVEL_BADGES = {
  lead: {
    label: "Lead",
    className: "badge-lead",
  },
  specialist: {
    label: "SPC",
    className: "badge-spc",
  },
  intern: {
    label: "INT",
    className: "badge-int",
  },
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

  const getAgentStatus = (
    agent: Agent,
  ): "active" | "blocked" | "idle" | "offline" => {
    if (agent.status === "active") return "active";
    if (agent.status === "blocked") return "blocked";
    if (agent.status === "offline") return "offline";
    // Check recent heartbeat
    if (
      agent.last_heartbeat &&
      Date.now() - new Date(agent.last_heartbeat).getTime() <
        HEARTBEAT_TIMEOUT_MS
    ) {
      return "active";
    }
    return "idle";
  };

  const getStatusStyles = (
    status: "active" | "blocked" | "idle" | "offline",
  ) => {
    const styles = {
      active: {
        text: "text-[--color-accent-success]",
        dot: "bg-[--color-accent-success]",
        glow: "shadow-[--color-accent-success]/50",
      },
      blocked: {
        text: "text-[--color-accent-danger]",
        dot: "bg-[--color-accent-danger]",
        glow: "shadow-[--color-accent-danger]/50",
      },
      idle: {
        text: "text-[--color-accent-warning]",
        dot: "bg-[--color-accent-warning]",
        glow: "shadow-[--color-accent-warning]/50",
      },
      offline: {
        text: "text-[--color-text-muted]",
        dot: "bg-[--color-text-muted]",
        glow: "",
      },
    };
    return styles[status];
  };

  // Filter agents by search query
  const filteredAgents = agents.filter(
    (agent) =>
      searchQuery === "" ||
      agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.role.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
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
    },
    [filteredAgents, focusedIndex],
  );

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
      <div className="p-4 border-b border-[--color-border] bg-[--gradient-subtle]">
        <div className="flex items-center justify-between">
          <h2
            className="text-sm font-bold text-[--color-text-primary] uppercase tracking-wider"
            id="agents-list-label"
          >
            Team Agents
          </h2>
          <span className="text-xs font-bold text-[--color-text-muted] bg-[--color-bg-muted] px-2.5 py-1 rounded-full">
            {agents.length}
          </span>
        </div>
      </div>

      {/* Search Input */}
      <div className="px-3 py-3 border-b border-[--color-border-subtle]">
        <div className="relative">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[--color-text-muted]"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            type="search"
            placeholder="Search agents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className="input pl-10 py-2.5 text-sm bg-[--color-bg-main]"
            aria-label="Search agents by name or role"
          />
        </div>
      </div>

      {/* Agents List */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto p-2 space-y-1"
        role="listbox"
        aria-labelledby="agents-list-label"
        aria-activedescendant={
          focusedIndex >= 0
            ? `agent-${filteredAgents[focusedIndex]?.id}`
            : undefined
        }
      >
        {filteredAgents.length === 0 ? (
          <div className="text-center py-10 px-4">
            <div className="text-3xl mb-3 opacity-30">🔍</div>
            <div className="text-sm text-[--color-text-muted]">
              No agents found
            </div>
            <div className="text-xs text-[--color-text-muted] mt-1 opacity-60">
              Try a different search
            </div>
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

      {/* Footer info */}
      <div className="p-3 border-t border-[--color-border] text-center">
        <div className="flex items-center justify-center gap-4 text-[10px] text-[--color-text-muted] uppercase tracking-wider">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[--color-accent-success]" />
            {agents.filter(a => getAgentStatus(a) === 'active').length} Online
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[--color-accent-warning]" />
            {agents.filter(a => getAgentStatus(a) === 'idle').length} Standby
          </span>
        </div>
      </div>
    </aside>
  );
}

interface AgentListItemProps {
  agent: Agent;
  status: "active" | "blocked" | "idle" | "offline";
  statusStyles: { text: string; dot: string; glow: string };
  levelBadge: { label: string; className: string };
  isSelected?: boolean;
  isFocused?: boolean;
  onClick?: () => void;
}

function AgentListItem({
  agent,
  status,
  statusStyles,
  levelBadge,
  isSelected,
  isFocused,
  onClick,
}: AgentListItemProps) {
  return (
    <button
      id={`agent-${agent.id}`}
      onClick={onClick}
      role="option"
      aria-selected={isSelected}
      aria-label={`${agent.name}, ${agent.role}, status: ${STATUS_TEXT[status]}`}
      className={`agent-item w-full text-left ${isSelected ? "selected" : ""} ${isFocused ? "bg-[--color-bg-hover]" : ""}`}
    >
      {/* Avatar with status indicator */}
      <div className="relative flex-shrink-0">
        <div
          className="w-10 h-10 flex items-center justify-center text-lg rounded-xl bg-[--color-bg-muted] border border-[--color-border] shadow-sm"
          aria-hidden="true"
        >
          {agent.avatar_emoji}
        </div>
        {/* Status indicator */}
        <div
          className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-[2.5px] border-[--color-bg-sidebar] ${statusStyles.dot} ${status === "active" ? `shadow-sm ${statusStyles.glow}` : ""}`}
          aria-hidden="true"
        />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-[--color-text-sidebar] font-semibold text-sm truncate">
            {agent.name}
          </span>
          <span
            className={`badge ${levelBadge.className}`}
            aria-label={`Level: ${levelBadge.label}`}
          >
            {levelBadge.label}
          </span>
        </div>
        <div className="text-xs text-[--color-text-muted] truncate font-medium">
          {agent.role}
        </div>
        <div className="flex items-center gap-1.5 mt-1">
          <div className={`w-1.5 h-1.5 rounded-full ${statusStyles.dot} ${status === "active" ? "animate-pulse" : ""}`} />
          <span className={`text-[11px] font-medium ${statusStyles.text}`}>
            {STATUS_TEXT[status]}
          </span>
        </div>
      </div>
    </button>
  );
}

export default AgentsSidebar;
