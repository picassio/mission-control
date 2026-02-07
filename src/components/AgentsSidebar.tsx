/**
 * Agents Sidebar - TimeFlow-inspired team member list
 *
 * Features:
 * - Clean card-based agent list
 * - Status dots with semantic colors
 * - Level badges (Lead, SPC, INT)
 * - Search functionality
 * - Keyboard navigation
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { Search, Users, Wifi, WifiOff, Clock } from "lucide-react";
import { cn } from "../lib/utils";
import type { Agent } from "../lib/database.types";
import { AGENT_STATUS } from "../lib/constants";

interface AgentsSidebarProps {
  agents: Agent[];
  onAgentSelect?: (agent: Agent) => void;
}

// Status icons (component-specific, colors from shared constants)
const STATUS_ICONS: Record<string, typeof Wifi> = {
  active: Wifi, blocked: WifiOff, idle: Clock, offline: WifiOff,
};

const STATUS_CONFIG = Object.fromEntries(
  Object.entries(AGENT_STATUS).map(([key, cfg]) => [
    key, { ...cfg, icon: STATUS_ICONS[key] || WifiOff },
  ]),
) as Record<string, { label: string; color: string; dotColor: string; icon: typeof Wifi }>;

// Level badge configuration
const LEVEL_CONFIG = {
  lead: { label: "Lead", className: "bg-amber-500/20 text-amber-400" },
  specialist: { label: "SPC", className: "bg-accent-500/20 text-accent-400" },
  intern: { label: "INT", className: "bg-purple-500/20 text-purple-400" },
} as const;

const HEARTBEAT_TIMEOUT_MS = 20 * 60 * 1000; // 20 minutes

export function AgentsSidebar({ agents, onAgentSelect }: AgentsSidebarProps) {
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const listRef = useRef<HTMLDivElement>(null);

  const handleAgentClick = useCallback((agent: Agent) => {
    setSelectedAgentId(agent.id);
    onAgentSelect?.(agent);
  }, [onAgentSelect]);

  const getAgentStatus = (
    agent: Agent,
  ): "active" | "blocked" | "idle" | "offline" => {
    if (agent.status === "active") return "active";
    if (agent.status === "blocked") return "blocked";
    if (agent.status === "offline") return "offline";
    if (
      agent.last_heartbeat &&
      Date.now() - new Date(agent.last_heartbeat).getTime() <
        HEARTBEAT_TIMEOUT_MS
    ) {
      return "active";
    }
    return "idle";
  };

  // Filter agents by search query
  const filteredAgents = agents.filter(
    (agent) =>
      searchQuery === "" ||
      agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.role.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  // Count online/standby
  const onlineCount = agents.filter(
    (a) => getAgentStatus(a) === "active",
  ).length;
  const standbyCount = agents.filter(
    (a) => getAgentStatus(a) === "idle",
  ).length;

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusedIndex((i) => Math.min(i + 1, filteredAgents.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusedIndex((i) => Math.max(i - 1, 0));
      } else if (
        e.key === "Enter" &&
        focusedIndex >= 0 &&
        focusedIndex < filteredAgents.length
      ) {
        e.preventDefault();
        handleAgentClick(filteredAgents[focusedIndex]);
      }
    },
    [filteredAgents, focusedIndex, handleAgentClick],
  );

  // Reset focus when search changes
  useEffect(() => {
    setFocusedIndex(-1);
  }, [searchQuery]);

  return (
    <aside
      className="flex flex-col h-screen bg-base-950 border-r border-base-800"
      style={{ width: "280px" }}
      role="complementary"
      aria-label="Agents list"
    >
      {/* Header */}
      <div className="px-4 py-4 border-b border-base-800">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-base-100 uppercase tracking-wider">
            Team Agents
          </h2>
          <span className="px-2 py-0.5 text-xs font-medium text-base-400 bg-base-800 rounded-full">
            {agents.length}
          </span>
        </div>
      </div>

      {/* Search */}
      <div className="px-3 py-3 border-b border-base-800">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-base-500" />
          <input
            type="search"
            placeholder="Search agents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full pl-9 pr-3 py-2 bg-base-900 border border-base-800 rounded-lg text-sm text-base-200 placeholder:text-base-500 focus:outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500"
            aria-label="Search agents by name or role"
          />
        </div>
      </div>

      {/* Agent List */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto p-2 space-y-1"
        role="listbox"
        aria-label="Agents"
      >
        {filteredAgents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-12 h-12 rounded-full bg-base-800 flex items-center justify-center mb-3">
              <Users className="w-6 h-6 text-base-600" />
            </div>
            <p className="text-sm font-medium text-base-400">No agents found</p>
            <p className="text-xs text-base-500 mt-1">Try a different search</p>
          </div>
        ) : (
          filteredAgents.map((agent, index) => {
            const status = getAgentStatus(agent);
            const statusConfig = STATUS_CONFIG[status];
            const levelConfig = LEVEL_CONFIG[agent.level];

            return (
              <button
                key={agent.id}
                onClick={() => handleAgentClick(agent)}
                role="option"
                aria-selected={selectedAgentId === agent.id}
                className={cn(
                  "w-full flex items-center gap-3 p-3 rounded-xl text-left transition-all",
                  selectedAgentId === agent.id
                    ? "bg-accent-500/10 border border-accent-500/30"
                    : "hover:bg-base-800/70 border border-transparent",
                  focusedIndex === index && "bg-base-800",
                )}
              >
                {/* Avatar */}
                <div className="relative flex-shrink-0">
                  <div className="w-10 h-10 rounded-full bg-base-800 flex items-center justify-center text-lg border border-base-700">
                    {agent.avatar_emoji}
                  </div>
                  <div
                    className={cn(
                      "absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-base-950",
                      statusConfig.dotColor,
                      status === "active" && "animate-pulse",
                    )}
                  />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-base-100 truncate">
                      {agent.name}
                    </span>
                    <span
                      className={cn(
                        "px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider rounded",
                        levelConfig.className,
                      )}
                    >
                      {levelConfig.label}
                    </span>
                  </div>
                  <p className="text-xs text-base-500 truncate">{agent.role}</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <div
                      className={cn(
                        "w-1.5 h-1.5 rounded-full",
                        statusConfig.dotColor,
                      )}
                    />
                    <span
                      className={cn(
                        "text-[11px] font-medium",
                        statusConfig.color,
                      )}
                    >
                      {statusConfig.label}
                    </span>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Footer Stats */}
      <div className="px-4 py-3 border-t border-base-800">
        <div className="flex items-center justify-center gap-6 text-xs text-base-500">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            {onlineCount} Online
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            {standbyCount} Standby
          </span>
        </div>
      </div>
    </aside>
  );
}

export default AgentsSidebar;
