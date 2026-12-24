import type { Prisma } from "@prisma/client";
import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, notFound } from "@/lib/errors";
import { recognizeClothing } from "@/lib/services/recognition";
import { readFile } from "@/lib/storage";
import { serializeItem } from "@/lib/wardrobe";

/** Re-run AI recognition (e.g. after installing the vision model). Returns a suggestion; does not overwrite. */
export const POST = route<{ id: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const item = await db.wardrobeItem.findFirst({ where: { id: (await params).id, userId: user.id } });
  if (!item) throw notFound("Item");
  if (!item.imagePath) throw badRequest("This item has no photo to analyse.");
  const d = await recognizeClothing(await readFile(item.imagePath));
  await db.wardrobeItem.update({ where: { id: item.id }, data: { aiRaw: { confidence: d.confidence, palette: d.palette, isClothing: d.isClothing, lastSuggestion: d.source } as unknown as Prisma.InputJsonValue } });
  return { item: serializeItem(item), suggestion: d };
});
