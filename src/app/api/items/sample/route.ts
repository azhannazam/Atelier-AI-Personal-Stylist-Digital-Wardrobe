import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { SAMPLE_ITEMS } from "@/lib/fashion/sample-wardrobe";
import { ensureReferenceData } from "@/lib/reference-data";

/** DEVELOPMENT SAMPLE DATA: adds clearly-labelled sample items (illustrations, no photos). */
export const POST = route(async () => {
  const user = await requireApiUser();
  const existing = await db.wardrobeItem.count({ where: { userId: user.id, isSample: true } });
  if (existing) return { ok: true, added: 0 };
  await ensureReferenceData();
  await db.wardrobeItem.createMany({
    data: SAMPLE_ITEMS.map(({ key: _key, ...s }) => ({
      userId: user.id,
      name: s.name,
      categoryId: s.category,
      subcategory: s.subcategory,
      primaryColor: s.primaryColor,
      primaryHex: s.primaryHex,
      secondaryColors: s.secondaryColors ?? [],
      pattern: s.pattern,
      material: s.material ?? null,
      fit: s.fit ?? null,
      styles: s.styles,
      seasons: s.seasons ?? ["spring", "summer", "autumn", "winter"],
      formality: s.formality,
      warmth: s.warmth,
      status: "ready",
      aiSource: "sample",
      isSample: true,
    })),
  });
  return { ok: true, added: SAMPLE_ITEMS.length };
});

/** Remove all sample items (and outfits that used them, via cascade). */
export const DELETE = route(async () => {
  const user = await requireApiUser();
  const sampleIds = (await db.wardrobeItem.findMany({ where: { userId: user.id, isSample: true }, select: { id: true } })).map((i) => i.id);
  await db.outfit.deleteMany({ where: { userId: user.id, items: { some: { itemId: { in: sampleIds } } } } });
  const { count } = await db.wardrobeItem.deleteMany({ where: { userId: user.id, isSample: true } });
  return { ok: true, removed: count };
});
