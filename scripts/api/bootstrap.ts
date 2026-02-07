/**
 * Bootstrap file API: read/write shared agent files.
 */

import * as fs from "fs";
import * as path from "path";
import { json, error, safe } from "./helpers";
import { AGENTS_DIR } from "../shared/workspace";

const ALLOWED_FILES = ["TOOLS.md", "HEARTBEAT.md", "AGENTS.md", "MEMORY.md", "USER.md"];

export const handleGetBootstrapFile = safe(async (req: Request, filename: string) => {
  if (!ALLOWED_FILES.includes(filename)) {
    return error(`File not allowed. Allowed: ${ALLOWED_FILES.join(", ")}`, 400);
  }

  const filePath = path.join(AGENTS_DIR, filename);
  if (!fs.existsSync(filePath)) return error(`File not found: ${filename}`, 404);

  const content = fs.readFileSync(filePath, "utf-8");
  const stats = fs.statSync(filePath);

  return json({ filename, content, lastModified: stats.mtime.toISOString(), size: stats.size });
});

export const handleUpdateBootstrapFile = safe(async (req: Request, filename: string) => {
  if (!ALLOWED_FILES.includes(filename)) {
    return error(`File not allowed. Allowed: ${ALLOWED_FILES.join(", ")}`, 400);
  }

  const body = await req.json();
  if (body.content === undefined) return error("content is required", 400);

  const filePath = path.join(AGENTS_DIR, filename);

  // Backup before overwrite
  if (fs.existsSync(filePath)) {
    fs.copyFileSync(filePath, path.join(AGENTS_DIR, `.${filename}.backup`));
  }

  fs.writeFileSync(filePath, body.content, "utf-8");
  console.log(`📝 Bootstrap file updated: ${filename}`);

  return json({ success: true, filename, savedAt: new Date().toISOString() });
});
