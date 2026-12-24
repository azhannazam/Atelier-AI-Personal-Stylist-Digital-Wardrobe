import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { badRequest, notFound } from "@/lib/errors";
import { replacementCandidates } from "@/lib/fashion/generator";
import { getOwnedOutfit, itemImage, loadStyleContext, loadWardrobe, toEngineItem } from "@/lib/wardrobe";

/** Ranked replacement candidates for one piece of the outfit. */
export const GET = route<{ id: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const o = await getOwnedOutfit(user.id, (await params).id);
  if (!o) throw notFound("Outfit");
  const itemId = req.nextUrl.searchParams.get("itemId");
  if (!itemId || !o.items.some((i) => i.itemId === itemId)) throw badRequest("Choose an item from this outfit to replace.");
  const { rows, items } = await loadWardrobe(user.id);
  const stored = (o.context ?? {}) as { weather?: never };
  const ctx = await loadStyleContext(user.id, { occasion: o.occasion, styles: o.styles, weather: stored.weather ?? null });
  const current = o.items.map((oi) => toEngineItem(oi.item));
  const rowMap = new Map(rows.map((r) => [r.id, r]));
  const candidates = replacementCandidates(items, current, itemId, ctx, 10).map((c) => {
    const r = rowMap.get(c.item.id)!;
    return { id: c.item.id, name: c.item.name, score: Math.round(c.score), delta: c.delta, primaryHex: c.item.primaryHex, ...itemImage(r) };
  });
  return { candidates };
});
