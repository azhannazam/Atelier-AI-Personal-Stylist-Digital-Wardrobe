import type { Prisma } from "@prisma/client";
import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, notFound } from "@/lib/errors";
import { getColor } from "@/lib/fashion/colors";
import { recreateLook, type ReferenceAnalysis } from "@/lib/fashion/recreate";
import { getStyle } from "@/lib/fashion/styles";
import { getSubcategory } from "@/lib/fashion/taxonomy";
import { recreateSchema } from "@/lib/validation";
import { itemImage, loadStyleContext, loadWardrobe, persistOutfit, serializeOutfit } from "@/lib/wardrobe";

/** Build a reference "analysis" from a built-in style guide (key pieces in the style's palette). */
function analysisFromStyle(key: string): ReferenceAnalysis | null {
  const st = getStyle(key);
  if (!st) return null;
  const picks = new Map<string, string>();
  for (const sub of st.keyPieces) {
    const cat = getSubcategory(sub)?.category;
    if (cat && !picks.has(cat) && ["tops", "bottoms", "shoes", "outerwear"].includes(cat)) picks.set(cat, sub);
  }
  // A defining accessory (e.g. the hijab for Modest) belongs in the reference too.
  const defining = st.keyPieces.find((sub) => getSubcategory(sub)?.group === "hijab");
  if (defining) picks.set("headwear", defining);
  const palette = st.palette.slice(0, 4);
  return {
    aesthetic: st.label, styles: [st.key], formality: (st.formality[0] + st.formality[1]) / 2, source: "manual",
    palette: palette.map((c) => ({ name: c, hex: getColor(c)!.hex })), stylingTechniques: st.rules, silhouette: null,
    items: [...picks.entries()].map(([category, subcategory], i) => ({ category: category as ReferenceAnalysis["items"][number]["category"], subcategory, color: palette[i % palette.length] })),
  };
}

/** Recreate This Look (differentiator B). */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const row = await db.savedInspiration.findFirst({ where: { id: (await params).id, userId: user.id } });
  if (!row) throw notFound("Inspiration");
  const { modifier, analysis: override } = recreateSchema.parse(await readJson(req));
  let analysis = (override ?? row.analysis ?? (row.styleKey ? analysisFromStyle(row.styleKey) : null)) as ReferenceAnalysis | null;
  if (!analysis) throw badRequest("Analyse the photo first (or add the items you see in it).");
  if (!analysis.items.length) throw badRequest("No clothing items were identified yet. Add the items you see in the photo to recreate it.");
  // Only persist edited items once they're valid, so a failed recreate never overwrites a good analysis.
  if (override) await db.savedInspiration.update({ where: { id: row.id }, data: { analysis: override as unknown as Prisma.InputJsonValue } });

  const { rows, items } = await loadWardrobe(user.id);
  if (!items.length) throw badRequest("Add items to your wardrobe first.");
  const ctx = await loadStyleContext(user.id);
  const result = recreateLook(items, analysis, ctx, modifier);
  const media = new Map(rows.map((r) => [r.id, { name: r.name, ...itemImage(r) }]));
  let outfit = null;
  if (result.outfit) outfit = serializeOutfit(await persistOutfit(user.id, result.outfit, { source: "recreate", request: { inspirationId: row.id, modifier } }));
  const alternatives = [];
  for (const alt of result.alternatives) alternatives.push(serializeOutfit(await persistOutfit(user.id, alt, { source: "recreate", request: { inspirationId: row.id, modifier } })));
  return {
    analysis,
    modifier,
    overallSimilarity: result.overallSimilarity,
    disclaimer: result.disclaimer,
    differences: result.differences,
    matches: result.matches.map((m) => ({ ref: m.ref, similarity: m.similarity, quality: m.quality, note: m.note, item: m.item ? { id: m.item.id, ...media.get(m.item.id)! } : null })),
    missing: result.missing,
    outfit,
    alternatives,
  };
});
