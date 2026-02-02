import { useState } from "react";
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

  return (
    <aside 
      className="bg-[--color-bg-sidebar] flex flex-col h-screen"
      style={{ width: "var(--spacing-sidebar-width)" }}
    >
      {/* Logo */}
      <div className="p-4 flex items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[--color-border-dark] flex items-center justify-center">
          <div className="w-3 h-3 rounded-full bg-[#444]" />
        </div>
      </div>

      {/* Agents Header */}
      <div className="px-4 py-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-[--color-text-sidebar] tracking-wider">
          AGENTS
        </span>
        <span className="text-xs text-[--color-text-secondary]">{agents.length}</span>
      </div>

      {/* Agents List */}
      <div className="flex-1 overflow-y-auto px-2 space-y-1">
        {agents.map((agent) => {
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
              onClick={() => handleAgentClick(agent)}
            />
          );
        })}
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
  onClick?: () => void;
}

function AgentListItem({ agent, status, statusStyles, levelBadge, isSelected, onClick }: AgentListItemProps) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-[--color-bg-hover] cursor-pointer transition-colors text-left ${
        isSelected ? "bg-[--color-bg-hover] ring-1 ring-[--color-text-sidebar]" : ""
      }`}
    >
      {/* Avatar */}
      <div className="w-8 h-8 rounded-lg bg-[--color-border-dark] flex items-center justify-center text-lg">
        {agent.avatar_emoji}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[--color-text-sidebar] font-medium text-sm">
            {agent.name}
          </span>
          <span className={`text-[9px] px-1.5 py-0.5 rounded font-semibold tracking-wide ${levelBadge.className}`}>
            {levelBadge.label}
          </span>
        </div>
        <div className="text-[--color-text-secondary] text-xs">{agent.role}</div>
        <div className="flex items-center gap-1.5 mt-0.5">
          <div className={`w-1.5 h-1.5 rounded-full ${statusStyles.dot}`} />
          <span className={`text-[10px] font-medium tracking-wide ${statusStyles.text}`}>
            {STATUS_TEXT[status]}
          </span>
        </div>
      </div>
    </button>
  );
}
