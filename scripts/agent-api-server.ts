#!/usr/bin/env bun
/**
 * Agent API Server
 *
 * Local API server handling agent sync between Mission Control and OpenClaw.
 * See scripts/api/ for route handlers.
 */

import { networkInterfaces } from "os";
import { verifyAuth, corsOptions, json, error } from "./api/helpers";
import { handleCreateAgent, handleUpdateAgent, handleDeleteAgent, handleSyncAll, handleSyncOne, handleStatus } from "./api/agents";
import { handleSyncSkills, handleSyncAgentSkills, syncSkillsFromOpenClaw } from "./api/skills";
import { handleGetHeartbeats, handleRebalanceHeartbeats, handleSyncHeartbeat, handleClearSessions } from "./api/heartbeat";
import { handleListDocuments, handleGetDocument, handleGetDocumentContent, handleRegisterDocument, handleDeleteDocument, handleScanDocuments } from "./api/documents";
import { handleGetLogSources, handleGetLogs } from "./api/logs";
import { handleGetBootstrapFile, handleUpdateBootstrapFile } from "./api/bootstrap";

const PORT = parseInt(process.env.AGENT_API_PORT || "3002");
const HOSTNAME = process.env.AGENT_API_HOST || "0.0.0.0";

// ── Route Table ─────────────────────────────────────────

type Handler = (req: Request, ...args: string[]) => Promise<Response>;

interface Route {
  method: string;
  pattern: string | RegExp;
  handler: Handler;
  auth: "none" | "user" | "admin";
}

const routes: Route[] = [
  // Health
  { method: "GET", pattern: "/health", handler: async () => json({ status: "ok", timestamp: new Date().toISOString() }), auth: "none" },

  // Agents
  { method: "POST", pattern: "/api/agents/create", handler: handleCreateAgent, auth: "admin" },
  { method: "POST", pattern: "/api/agents/update", handler: handleUpdateAgent, auth: "admin" },
  { method: "POST", pattern: "/api/agents/delete", handler: handleDeleteAgent, auth: "admin" },
  { method: "POST", pattern: "/api/agents/sync", handler: handleSyncAll, auth: "admin" },
  { method: "POST", pattern: "/api/agents/sync-one", handler: handleSyncOne, auth: "admin" },
  { method: "GET", pattern: "/api/agents/status", handler: handleStatus, auth: "user" },
  { method: "POST", pattern: "/api/agents/clear-sessions", handler: handleClearSessions, auth: "admin" },

  // Skills
  { method: "GET", pattern: "/api/skills/sync", handler: handleSyncSkills, auth: "admin" },
  { method: "POST", pattern: "/api/skills/assign", handler: handleSyncAgentSkills, auth: "admin" },

  // Heartbeats
  { method: "GET", pattern: "/api/heartbeats", handler: handleGetHeartbeats, auth: "user" },
  { method: "POST", pattern: "/api/heartbeats/rebalance", handler: handleRebalanceHeartbeats, auth: "admin" },
  { method: "POST", pattern: "/api/heartbeats/sync", handler: handleSyncHeartbeat, auth: "admin" },

  // Logs
  { method: "GET", pattern: "/api/logs/sources", handler: handleGetLogSources, auth: "user" },
  { method: "GET", pattern: "/api/logs", handler: handleGetLogs, auth: "user" },

  // Bootstrap files
  { method: "GET", pattern: /^\/api\/bootstrap\/(.+\.md)$/, handler: handleGetBootstrapFile as Handler, auth: "user" },
  { method: "PUT", pattern: /^\/api\/bootstrap\/(.+\.md)$/, handler: handleUpdateBootstrapFile as Handler, auth: "admin" },

  // Documents
  { method: "GET", pattern: "/api/documents", handler: handleListDocuments, auth: "user" },
  { method: "POST", pattern: "/api/documents/register", handler: handleRegisterDocument, auth: "admin" },
  { method: "POST", pattern: "/api/documents/scan", handler: handleScanDocuments, auth: "admin" },
  { method: "GET", pattern: /^\/api\/documents\/([^/]+)\/content$/, handler: handleGetDocumentContent as Handler, auth: "user" },
  { method: "GET", pattern: /^\/api\/documents\/([^/]+)$/, handler: handleGetDocument as Handler, auth: "user" },
  { method: "DELETE", pattern: /^\/api\/documents\/([^/]+)$/, handler: handleDeleteDocument as Handler, auth: "admin" },
];

// ── Router ──────────────────────────────────────────────

function matchRoute(method: string, pathname: string): { route: Route; params: string[] } | null {
  for (const route of routes) {
    if (route.method !== method) continue;

    if (typeof route.pattern === "string") {
      if (route.pattern === pathname) return { route, params: [] };
    } else {
      const match = pathname.match(route.pattern);
      if (match) return { route, params: match.slice(1) };
    }
  }
  return null;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const server = Bun.serve({
  port: PORT,
  hostname: HOSTNAME,
  async fetch(req) {
    const url = new URL(req.url);

    // CORS preflight
    if (req.method === "OPTIONS") return corsOptions();

    // Match route
    const matched = matchRoute(req.method, url.pathname);
    if (!matched) return error("Not found", 404);

    const { route, params } = matched;

    // Auth check
    if (route.auth !== "none") {
      const auth = await verifyAuth(req);
      if (!auth.authenticated) return error(auth.error || "Unauthorized", 401);
      if (route.auth === "admin" && !auth.isAdmin) return error("Admin access required", 403);
    }

    // Call handler with params
    return route.handler(req, ...params);
  },
});

// ── Startup ─────────────────────────────────────────────

const lanIp = (() => {
  try {
    const nets = networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const net of nets[name] || []) {
        if (net.family === "IPv4" && !net.internal) return net.address;
      }
    }
  } catch { /* ignore */ }
  return "localhost";
})();

// Skill sync on startup + periodic
const SKILL_SYNC_MS = parseInt(process.env.SKILL_SYNC_INTERVAL || "3600000");

(async () => {
  console.log("🔄 Syncing skills from OpenClaw on startup...");
  const result = await syncSkillsFromOpenClaw();
  console.log(result.success
    ? `✅ Skills synced: ${result.synced}/${result.total} (${result.errors} errors)`
    : `⚠️  Skills sync failed: ${result.error}`);
})();

setInterval(async () => {
  const result = await syncSkillsFromOpenClaw();
  if (result.success) console.log(`🔄 Skills synced: ${result.synced}/${result.total}`);
}, SKILL_SYNC_MS);

console.log(`
🚀 Agent API Server running!

   Local:  http://localhost:${PORT}
   LAN:    http://${lanIp}:${PORT}

Endpoints: ${routes.length} routes (${routes.filter((r) => r.auth === "admin").length} admin, ${routes.filter((r) => r.auth === "user").length} user, ${routes.filter((r) => r.auth === "none").length} public)

Auto-sync: Agent skills → OpenClaw on create/update
Skills catalog: synced on startup + every ${Math.round(SKILL_SYNC_MS / 60000)} minutes

Press Ctrl+C to stop.
`);
