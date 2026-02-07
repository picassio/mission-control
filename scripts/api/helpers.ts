/**
 * Shared API helpers: error handling, CORS, agent lookup.
 *
 * Eliminates 30+ repeated try/catch blocks, 8 agent lookups,
 * and 28 CORS wrapping calls.
 */

import { exec } from "child_process";
import { promisify } from "util";
import { createServiceClient, createAnonClient, SUPABASE_SERVICE_KEY } from "../shared/supabase";

export const execAsync = promisify(exec);
export const supabase = createServiceClient();
export const supabaseAuth = createAnonClient();
export const API_TOKEN = process.env.AGENT_API_TOKEN || SUPABASE_SERVICE_KEY;

// ── CORS ────────────────────────────────────────────────

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-API-Token",
};

export function corsOptions(): Response {
  return new Response(null, { headers: CORS_HEADERS });
}

function addCors(response: Response): Response {
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

// ── Response Helpers ────────────────────────────────────

export function json(data: unknown, status = 200): Response {
  return addCors(Response.json(data, { status }));
}

export function error(message: string, status = 500): Response {
  return json({ error: message }, status);
}

export function text(content: string, contentType = "text/plain", status = 200): Response {
  return addCors(new Response(content, {
    status,
    headers: { "Content-Type": contentType },
  }));
}

export function success(data: Record<string, unknown> = {}): Response {
  return json({ success: true, ...data });
}

// ── Error-Handling Wrapper ──────────────────────────────

type Handler = (req: Request, ...args: string[]) => Promise<Response>;

/**
 * Wrap a handler with try/catch. Replaces 30+ identical try/catch blocks.
 */
export function safe(handler: Handler): Handler {
  return async (req: Request, ...args: string[]) => {
    try {
      return await handler(req, ...args);
    } catch (err) {
      console.error("API error:", err);
      return error((err as Error).message);
    }
  };
}

// ── Agent Lookup ────────────────────────────────────────

interface AgentRecord {
  id: string;
  name: string;
  [key: string]: unknown;
}

/**
 * Find an agent by ID or name. Replaces 8+ copies of the same query pattern.
 */
export async function findAgent(
  idOrName: { id?: string; name?: string },
  select = "*",
): Promise<AgentRecord | null> {
  let query = supabase.from("agents").select(select);

  if (idOrName.id) {
    query = query.eq("id", idOrName.id);
  } else if (idOrName.name) {
    query = query.ilike("name", idOrName.name);
  } else {
    return null;
  }

  const { data } = await query.single();
  return data;
}

/**
 * Require an agent exists, or return a 404 Response.
 */
export async function requireAgent(
  idOrName: { id?: string; name?: string },
  select = "*",
): Promise<AgentRecord | Response> {
  const agent = await findAgent(idOrName, select);
  if (!agent) return error("Agent not found", 404);
  return agent;
}

// ── Auth ────────────────────────────────────────────────

export interface AuthResult {
  authenticated: boolean;
  isAdmin: boolean;
  userId?: string;
  error?: string;
}

export async function verifyAuth(req: Request): Promise<AuthResult> {
  const authHeader = req.headers.get("Authorization");
  const tokenHeader = req.headers.get("X-API-Token");

  // API token check
  if (tokenHeader && API_TOKEN && tokenHeader === API_TOKEN) {
    return { authenticated: true, isAdmin: true };
  }

  if (!authHeader) {
    return { authenticated: false, isAdmin: false, error: "Missing Authorization header" };
  }

  const token = authHeader.replace("Bearer ", "");
  if (!token) {
    return { authenticated: false, isAdmin: false, error: "Invalid Authorization header" };
  }

  // Check if token matches API_TOKEN or service role key
  for (const validToken of [API_TOKEN, SUPABASE_SERVICE_KEY].filter(Boolean)) {
    if (validToken && token.length === validToken.length) {
      const { timingSafeEqual } = await import("crypto");
      try {
        if (timingSafeEqual(Buffer.from(token), Buffer.from(validToken))) {
          return { authenticated: true, isAdmin: true };
        }
      } catch { /* length mismatch */ }
    }
  }

  // JWT verification
  if (!supabaseAuth) {
    return { authenticated: false, isAdmin: false, error: "Auth not configured" };
  }

  try {
    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser(token);

    if (authError || !user) {
      return { authenticated: false, isAdmin: false, error: authError?.message || "Invalid token" };
    }

    const { data: dbUser } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    return {
      authenticated: true,
      isAdmin: dbUser?.role === "admin",
      userId: user.id,
    };
  } catch (err) {
    return { authenticated: false, isAdmin: false, error: (err as Error).message };
  }
}

// ── OpenClaw Gateway ────────────────────────────────────

export async function reloadGateway(): Promise<boolean> {
  try {
    await execAsync("openclaw gateway reload", { timeout: 10000 });
    return true;
  } catch {
    try {
      await execAsync("openclaw gateway restart", { timeout: 15000 });
      return true;
    } catch {
      return false;
    }
  }
}
