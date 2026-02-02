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
      className="bg-[--color-bg-sidebar] flex flex-col h-screen"
      style={{ width: "var(--spacing-sidebar-width)" }}
      role="complementary"
      aria-label="Agents list"
    >
      {/* Logo */}
      <div className="p-4 flex items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[--color-border-dark] flex items-center justify-center">
          <div className="w-3 h-3 rounded-full bg-[#444]" aria-hidden="true" />
        </div>
      </div>

      {/* Agents Header */}
      <div className="px-4 py-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-[--color-text-sidebar] tracking-wider" id="agents-list-label">
          AGENTS
        </span>
        <span className="text-xs text-[--color-text-secondary]" aria-label={`${agents.length} total agents`}>
          {agents.length}
        </span>
      </div>

      {/* Search Input */}
      <div className="px-3 pb-2">
        <input
          type="search"
          placeholder="Search agents..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          className="w-full px-3 py-2 bg-[--color-bg-hover] border border-[--color-border-dark] rounded-md
                   text-[--color-text-sidebar] placeholder-[--color-text-sidebar-muted] text-sm
                   focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label="Search agents by name or role"
        />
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
      className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-[--color-bg-hover] cursor-pointer transition-colors text-left ${
        isSelected ? "bg-[--color-bg-hover] ring-1 ring-[--color-text-sidebar]" : ""
      } ${isFocused ? "bg-[--color-bg-hover] ring-2 ring-blue-500" : ""}`}
    >
      {/* Avatar */}
      <div 
        className="w-8 h-8 rounded-lg bg-[--color-border-dark] flex items-center justify-center text-lg"
        aria-hidden="true"
      >
        {agent.avatar_emoji}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[--color-text-sidebar] font-medium text-sm">
            {agent.name}
          </span>
          <span 
            className={`text-[9px] px-1.5 py-0.5 rounded font-semibold tracking-wide ${levelBadge.className}`}
            aria-label={`Level: ${levelBadge.label}`}
          >
            {levelBadge.label}
          </span>
        </div>
        <div className="text-[--color-text-secondary] text-xs">{agent.role}</div>
        <div className="flex items-center gap-1.5 mt-0.5">
          <div className={`w-1.5 h-1.5 rounded-full ${statusStyles.dot}`} aria-hidden="true" />
          <span className={`text-[10px] font-medium tracking-wide ${statusStyles.text}`}>
            {STATUS_TEXT[status]}
          </span>
        </div>
      </div>
    </button>
  );
}
