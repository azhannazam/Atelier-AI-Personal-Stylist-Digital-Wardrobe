import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getColor } from "@/lib/fashion/colors";
import { badRequest, notFound } from "@/lib/errors";
import { getSubcategory } from "@/lib/fashion/taxonomy";
import { deleteFile } from "@/lib/storage";
import { itemUpdateSchema } from "@/lib/validation";
import { serializeItem } from "@/lib/wardrobe";

async function owned(userId: string, id: string) {
  const item = await db.wardrobeItem.findFirst({ where: { id, userId } });
  if (!item) throw notFound("Item");
  return item;
}

export const GET = route<{ id: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const item = await owned(user.id, (await params).id);
  const outfits = await db.outfit.count({ where: { userId: user.id, items: { some: { itemId: item.id } }, saved: true } });
  return { item: serializeItem(item), savedOutfits: outfits };
});

export const PATCH = route<{ id: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const item = await owned(user.id, (await params).id);
  const data = itemUpdateSchema.parse(await readJson(req));
  // Validate the resulting pair, not just the fields present in this request.
  const nextCategory = data.categoryId ?? item.categoryId, nextSub = data.subcategory ?? item.subcategory;
  if (getSubcategory(nextSub)?.category !== nextCategory) throw badRequest("That item type doesn't belong to the chosen category — pick a matching type.");
  // If the user picks a different named colour without a hex, use that colour's swatch.
  if (data.primaryColor && data.primaryColor !== item.primaryColor && !data.primaryHex) data.primaryHex = getColor(data.primaryColor)?.hex;
  const updated = await db.wardrobeItem.update({ where: { id: item.id }, data: { ...data, aiSource: item.aiSource?.includes("edited") ? item.aiSource : `${item.aiSource ?? "manual"}+edited` } });
  return { item: serializeItem(updated) };
});

/** Delete the item and its photos from disk. */
export const DELETE = route<{ id: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const item = await owned(user.id, (await params).id);
  await db.wardrobeItem.delete({ where: { id: item.id } });
  await Promise.all([deleteFile(item.imagePath), deleteFile(item.thumbPath), item.originalPath !== item.imagePath ? deleteFile(item.originalPath) : null]);
  return { ok: true };
});
