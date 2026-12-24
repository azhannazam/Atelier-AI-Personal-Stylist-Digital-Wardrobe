import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { deleteFile } from "@/lib/storage";
import { referenceAnalysisSchema } from "@/lib/validation";
import { serializeInspiration } from "@/lib/inspiration-dto";

async function owned(userId: string, id: string) {
  const row = await db.savedInspiration.findFirst({ where: { id, userId } });
  if (!row) throw notFound("Inspiration");
  return row;
}

export const GET = route<{ id: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  return { inspiration: serializeInspiration(await owned(user.id, (await params).id)) };
});

const patch = z.object({ title: z.string().trim().min(1).max(120).optional(), notes: z.string().trim().max(500).nullable().optional(), analysis: referenceAnalysisSchema.optional() });

/** Edit title/notes or correct the analysis manually (e.g. add items the AI missed). */
export const PATCH = route<{ id: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const row = await owned(user.id, (await params).id);
  const data = patch.parse(await readJson(req));
  const updated = await db.savedInspiration.update({
    where: { id: row.id },
    data: { title: data.title, notes: data.notes, ...(data.analysis ? { analysis: data.analysis as unknown as Prisma.InputJsonValue } : {}) },
  });
  return { inspiration: serializeInspiration(updated) };
});

export const DELETE = route<{ id: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const row = await owned(user.id, (await params).id);
  await db.savedInspiration.delete({ where: { id: row.id } });
  await deleteFile(row.imagePath);
  return { ok: true };
});
