/**
 * Documents API: list, get, register, scan, delete.
 */

import * as fs from "fs";
import * as path from "path";
import { supabase, json, error, safe } from "./helpers";
import { AGENTS_DIR } from "../shared/workspace";

// ── Helpers ─────────────────────────────────────────────

function readFileSummary(filePath: string): { content: string; size: number } {
  const stats = fs.statSync(filePath);
  const raw = fs.readFileSync(filePath, "utf-8");
  return {
    content: raw.length > 500 ? raw.substring(0, 500) + "..." : raw,
    size: stats.size,
  };
}

function titleFromFilename(filename: string): string {
  return filename
    .replace(/\.md$/, "")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// ── Route Handlers ──────────────────────────────────────

export const handleListDocuments = safe(async (req: Request) => {
  const url = new URL(req.url);
  const agentId = url.searchParams.get("agent_id");
  const taskId = url.searchParams.get("task_id");
  const type = url.searchParams.get("type");
  const search = url.searchParams.get("search");
  const limit = parseInt(url.searchParams.get("limit") || "50");
  const offset = parseInt(url.searchParams.get("offset") || "0");

  let query = supabase
    .from("documents")
    .select("*, agents:agent_id(id, name, avatar_emoji)", { count: "exact" })
    .order("updated_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (agentId) query = query.eq("agent_id", agentId);
  if (taskId) query = query.eq("task_id", taskId);
  if (type) query = query.eq("type", type);
  if (search) query = query.ilike("title", `%${search}%`);

  const { data, count, error: err } = await query;
  if (err) return error(err.message);

  return json({ documents: data || [], total: count || 0, limit, offset });
});

export const handleGetDocument = safe(async (req: Request, id: string) => {
  const { data, error: err } = await supabase
    .from("documents")
    .select("*, agents:agent_id(id, name, avatar_emoji)")
    .eq("id", id)
    .single();

  if (err || !data) return error("Document not found", 404);
  return json(data);
});

export const handleGetDocumentContent = safe(async (req: Request, id: string) => {
  const { data: doc, error: err } = await supabase
    .from("documents")
    .select("*, agents:agent_id(name)")
    .eq("id", id)
    .single();

  if (err || !doc) return error("Document not found", 404);

  // Read from workspace if possible
  if (doc.file_path && doc.agents?.name) {
    const filePath = path.join(AGENTS_DIR, doc.agents.name.toLowerCase(), doc.file_path);
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, "utf-8");
      return new Response(content, { headers: { "Content-Type": doc.mime_type || "text/markdown" } });
    }
  }

  return new Response(doc.content || "", { headers: { "Content-Type": "text/markdown" } });
});

export const handleRegisterDocument = safe(async (req: Request) => {
  const body = await req.json();
  if (!body.title || !body.file_path || !body.agent_name) {
    return error("title, file_path, and agent_name are required", 400);
  }

  const { data: agent } = await supabase.from("agents").select("id").ilike("name", body.agent_name).single();
  if (!agent) return error("Agent not found", 404);

  const fullPath = path.join(AGENTS_DIR, body.agent_name.toLowerCase(), body.file_path);
  if (!fs.existsSync(fullPath)) return error(`File not found: ${body.file_path}`, 404);

  const { content: summary, size } = readFileSummary(fullPath);

  // Check existing
  const { data: existing } = await supabase.from("documents").select("id")
    .eq("agent_id", agent.id).eq("file_path", body.file_path).single();

  if (existing) {
    const { data, error: err } = await supabase.from("documents")
      .update({ title: body.title, file_size: size, content: summary, updated_at: new Date().toISOString() })
      .eq("id", existing.id).select().single();
    if (err) return error(err.message);
    return json({ success: true, document: data, updated: true });
  }

  const { data, error: err } = await supabase.from("documents").insert({
    title: body.title, file_path: body.file_path, agent_id: agent.id, author_id: agent.id,
    task_id: body.task_id || null, type: body.type || "deliverable",
    tags: body.tags || [], file_size: size, mime_type: "text/markdown", content: summary,
  }).select().single();

  if (err) return error(err.message);
  return json({ success: true, document: data, created: true });
});

export const handleDeleteDocument = safe(async (req: Request, id: string) => {
  const { error: err } = await supabase.from("documents").delete().eq("id", id);
  if (err) return error(err.message);
  return json({ success: true });
});

export const handleScanDocuments = safe(async (req: Request) => {
  const body = await req.json().catch(() => ({}));
  const agentName = body.agent_name as string | undefined;
  const autoRegister = (body.auto_register as boolean) || false;

  const scanDirs = ["deliverables", "research", "reports", "workspace"];
  const results: Array<{ agent: string; file: string; title: string; status: "new" | "existing" }> = [];

  let agents: Array<{ id: string; name: string }> = [];
  if (agentName) {
    const { data } = await supabase.from("agents").select("id, name").ilike("name", agentName);
    agents = data || [];
  } else {
    const { data } = await supabase.from("agents").select("id, name");
    agents = data || [];
  }

  for (const agent of agents) {
    for (const dir of scanDirs) {
      const dirPath = path.join(AGENTS_DIR, agent.name.toLowerCase(), dir);
      if (!fs.existsSync(dirPath)) continue;

      for (const file of fs.readdirSync(dirPath).filter((f) => f.endsWith(".md"))) {
        const filePath = `${dir}/${file}`;
        const title = titleFromFilename(file);

        const { data: existing } = await supabase.from("documents").select("id")
          .eq("agent_id", agent.id).eq("file_path", filePath).single();

        if (!existing) {
          results.push({ agent: agent.name, file: filePath, title, status: "new" });
          if (autoRegister) {
            const fullPath = path.join(AGENTS_DIR, agent.name.toLowerCase(), filePath);
            const { content: summary, size } = readFileSummary(fullPath);
            await supabase.from("documents").insert({
              title, file_path: filePath, agent_id: agent.id, author_id: agent.id,
              type: dir === "research" ? "research" : "deliverable",
              tags: [], file_size: size, mime_type: "text/markdown", content: summary,
            });
          }
        } else {
          results.push({ agent: agent.name, file: filePath, title, status: "existing" });
        }
      }
    }
  }

  const newCount = results.filter((r) => r.status === "new").length;
  return json({ success: true, scanned: results.length, new: newCount, existing: results.length - newCount, registered: autoRegister ? newCount : 0, results });
});
