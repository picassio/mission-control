/**
 * Logs API: read from systemd, tmux, and log files.
 */

import * as fs from "fs";
import { execAsync, json, error, safe } from "./helpers";

interface LogSource {
  id: string;
  name: string;
  description: string;
  type: "systemd" | "file" | "tmux";
}

const LOG_SOURCES: LogSource[] = [
  { id: "gateway", name: "OpenClaw Gateway", description: "AI gateway service", type: "systemd" },
  { id: "daemon", name: "Agent Daemon", description: "Agent orchestration daemon", type: "tmux" },
  { id: "api", name: "Agent API", description: "Agent sync and document API", type: "tmux" },
  { id: "openclaw", name: "OpenClaw Sessions", description: "Session logs (JSON)", type: "file" },
];

export const handleGetLogSources = safe(async () => {
  return json({ sources: LOG_SOURCES });
});

export const handleGetLogs = safe(async (req: Request) => {
  const url = new URL(req.url);
  const sourceId = url.searchParams.get("source") || "gateway";
  const lines = parseInt(url.searchParams.get("lines") || "100");
  const since = url.searchParams.get("since");

  const source = LOG_SOURCES.find((s) => s.id === sourceId);
  if (!source) return error("Unknown log source", 400);

  let logs = "";
  let readError = null;

  try {
    switch (source.type) {
      case "systemd": {
        const sinceArg = since ? `--since "${since}"` : "--since '1 hour ago'";
        const { stdout } = await execAsync(`journalctl --user -u openclaw-gateway ${sinceArg} --no-pager -n ${lines} 2>/dev/null || echo "No logs available"`);
        logs = stdout;
        break;
      }
      case "tmux": {
        const session = sourceId === "daemon" ? "agent-daemon" : "agent-api";
        try {
          const { stdout } = await execAsync(`tmux capture-pane -t ${session} -p -S -${lines} 2>/dev/null`);
          logs = stdout || "(empty)";
        } catch { logs = `(tmux session "${session}" not found)`; }
        break;
      }
      case "file": {
        const today = new Date().toISOString().split("T")[0];
        const logFile = `/tmp/openclaw/openclaw-${today}.log`;
        if (fs.existsSync(logFile)) {
          const { stdout } = await execAsync(`tail -n ${lines} "${logFile}" 2>/dev/null`);
          logs = stdout.trim().split("\n").filter(Boolean).map((line) => {
            try {
              const obj = JSON.parse(line);
              const time = obj.time?.split("T")[1]?.split(".")[0] || "";
              return `${time} ${obj["1"] || obj["0"] || obj.msg || JSON.stringify(obj)}`;
            } catch { return line; }
          }).join("\n");
        } else {
          logs = `(log file not found: ${logFile})`;
        }
        break;
      }
    }
  } catch (err) {
    readError = (err as Error).message;
    logs = `Error reading logs: ${readError}`;
  }

  return json({ source, logs, lines, timestamp: new Date().toISOString(), error: readError });
});
