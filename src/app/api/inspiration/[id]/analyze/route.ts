import type { Prisma } from "@prisma/client";
import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, notFound } from "@/lib/errors";
import { analyseReference } from "@/lib/services/inspiration";
import { readFile } from "@/lib/storage";
import { serializeInspiration } from "@/lib/inspiration-dto";

/** Analyse the uploaded reference photo with the local vision model. */
export const POST = route<{ id: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const row = await db.savedInspiration.findFirst({ where: { id: (await params).id, userId: user.id } });
  if (!row) throw notFound("Inspiration");
  if (!row.imagePath) throw badRequest("Only uploaded photos can be analysed. For links, upload a screenshot you're allowed to use.");
  const { analysis, isOutfit, aiUsed } = await analyseReference(await readFile(row.imagePath));
  const updated = await db.savedInspiration.update({ where: { id: row.id }, data: { analysis: analysis as unknown as Prisma.InputJsonValue } });
  return { inspiration: serializeInspiration(updated), isOutfit, aiUsed };
});
