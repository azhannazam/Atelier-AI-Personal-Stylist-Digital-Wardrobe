import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { notFound } from "@/lib/errors";
import { ownsPath, readFile } from "@/lib/storage";

const TYPES: Record<string, string> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" };

/** Private image delivery: only the owner can load their photos. */
export const GET = route<{ path: string[] }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const rel = (await params).path.join("/");
  if (!ownsPath(user.id, rel)) throw notFound("Image");
  const ext = rel.split(".").pop()?.toLowerCase() ?? "";
  if (!TYPES[ext]) throw notFound("Image");
  let data: Buffer;
  try {
    data = await readFile(rel);
  } catch {
    throw notFound("Image");
  }
  return new NextResponse(new Uint8Array(data), {
    headers: { "Content-Type": TYPES[ext], "Cache-Control": "private, max-age=86400, immutable", "X-Content-Type-Options": "nosniff" },
  });
});
