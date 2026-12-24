import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { badRequest, notFound } from "@/lib/errors";
import { evaluate } from "@/lib/fashion/generator";
import { roleForCategory } from "@/lib/fashion/taxonomy";
import { learnFromFeedback } from "@/lib/stylist";
import { swapSchema } from "@/lib/validation";
import { carrySavedState, getOwnedOutfit, loadStyleContext, loadWardrobe, persistOutfit, serializeOutfit, toEngineItem } from "@/lib/wardrobe";

/** Replace (or remove, when withId is omitted) one piece and re-score the outfit. */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const o = await getOwnedOutfit(user.id, (await params).id);
  if (!o) throw notFound("Outfit");
  const { replaceId, withId } = swapSchema.parse(await readJson(req));
  const target = o.items.find((i) => i.itemId === replaceId);
  if (!target) throw badRequest("That item is not part of this outfit.");
  if (!withId && ["top", "bottom", "shoes"].includes(target.role)) throw badRequest("Tops, bottoms and shoes can be swapped but not removed.");
  if (withId && o.items.some((i) => i.itemId === withId)) throw badRequest("That item is already in this outfit.");
  const { items } = await loadWardrobe(user.id);
  const replacement = withId ? items.find((i) => i.id === withId) : null;
  if (withId && !replacement) throw notFound("Replacement item");
  if (replacement && roleForCategory(replacement.category) !== target.role) throw badRequest("Pick a replacement of the same kind (e.g. shoes for shoes).");
  const current = o.items.map((oi) => toEngineItem(oi.item));
  const next = replacement ? current.map((i) => (i.id === replaceId ? replacement : i)) : current.filter((i) => i.id !== replaceId);
  const ctxStored = (o.context ?? {}) as { weather?: never };
  const ctx = await loadStyleContext(user.id, { occasion: o.occasion, styles: o.styles, weather: ctxStored.weather ?? null });
  const g = evaluate(next, ctx, items);
  const created = await persistOutfit(user.id, g, { source: "engine:edited", occasion: o.occasion, weather: ctxStored.weather ?? null });
  const shownId = await carrySavedState(user.id, o, created);
  const saved = (await getOwnedOutfit(user.id, shownId))!;
  await learnFromFeedback(user.id, { type: "replace", itemIds: next.map((i) => i.id), coreItemIds: next.filter((i) => ["tops", "bottoms", "shoes", "outerwear"].includes(i.category)).map((i) => i.id), removedId: replaceId, addedId: withId });
  return { outfit: serializeOutfit(saved), previousScore: Math.round(o.score) };
});
