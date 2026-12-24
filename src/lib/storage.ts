import "server-only";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Private file storage on local disk (outside /public). Files are only served through
 * /api/images/..., which checks that the requesting user owns the path.
 * Swap this module for Supabase Storage / S3 when deploying (same interface).
 */
// turbopackIgnore: user photos are runtime data, not part of the build output.
const ROOT = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.STORAGE_DIR ?? "./storage");

function safeJoin(rel: string) {
  const full = path.resolve(/*turbopackIgnore: true*/ ROOT, rel);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Invalid storage path");
  return full;
}

export function userDir(userId: string) {
  if (!/^[a-z0-9]+$/i.test(userId)) throw new Error("Invalid user id");
  return `users/${userId}`;
}

export async function saveFile(userId: string, data: Buffer, ext: string, prefix = "img"): Promise<string> {
  const rel = `${userDir(userId)}/${prefix}-${randomUUID()}.${ext.replace(/[^a-z0-9]/gi, "")}`;
  const full = safeJoin(rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data);
  return rel;
}

export async function readFile(rel: string): Promise<Buffer> {
  return fs.readFile(safeJoin(rel));
}

export async function deleteFile(rel: string | null | undefined) {
  if (!rel) return;
  await fs.rm(safeJoin(rel), { force: true }).catch(() => undefined);
}

export async function deleteUserFiles(userId: string) {
  await fs.rm(safeJoin(userDir(userId)), { recursive: true, force: true }).catch(() => undefined);
}

/** True if the relative path belongs to the user. */
export function ownsPath(userId: string, rel: string) {
  return rel.startsWith(`${userDir(userId)}/`) && !rel.includes("..");
}

export function imageUrl(rel: string | null | undefined) {
  return rel ? `/api/images/${rel}` : null;
}
