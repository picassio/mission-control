/**
 * LiveIndicator Component
 *
 * Shows real-time connection status with animated dot.
 * Useful for showing WebSocket/SSE connection state.
 */

import { useState, useEffect } from "react";
import { cn } from "../lib/utils";

export type ConnectionStatus =
  | "connected"
  | "connecting"
  | "disconnected"
  | "error";

export interface LiveIndicatorProps {
  /** Current connection status */
  status: ConnectionStatus;
  /** Whether a new event was just received (triggers pulse) */
  hasNewEvent?: boolean;
  /** Show label text next to indicator */
  showLabel?: boolean;
  /** Custom class name */
  className?: string;
}

const statusConfig: Record<
  ConnectionStatus,
  { label: string; className: string }
> = {
  connected: {
    label: "Live",
    className: "connected",
  },
  connecting: {
    label: "Connecting...",
    className: "connecting",
  },
  disconnected: {
    label: "Offline",
    className: "disconnected",
  },
  error: {
    label: "Connection Error",
    className: "error",
  },
};

export function LiveIndicator({
  status,
  hasNewEvent = false,
  showLabel = true,
  className,
}: LiveIndicatorProps) {
  const [isPulsing, setIsPulsing] = useState(false);

  // Trigger pulse animation when new event received
  useEffect(() => {
    if (hasNewEvent && status === "connected") {
      setIsPulsing(true);
      const timeout = setTimeout(() => setIsPulsing(false), 1000);
      return () => clearTimeout(timeout);
    }
  }, [hasNewEvent, status]);

  const config = statusConfig[status];

  return (
    <div className={cn("live-indicator", className)}>
      <div className="relative">
        {/* Base dot */}
        <div
          className={cn(
            "live-indicator-dot",
            config.className,
            isPulsing && "animate-ping",
          )}
        />

        {/* Ping effect when pulsing */}
        {isPulsing && status === "connected" && (
          <div className="absolute inset-0 live-indicator-dot connected animate-ping" />
        )}
      </div>

      {showLabel && (
        <span className={cn("live-indicator-label", config.className)}>
          {config.label}
        </span>
      )}
    </div>
  );
}

export default LiveIndicator;
