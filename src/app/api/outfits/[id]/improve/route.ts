import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { notFound } from "@/lib/errors";
import { improveOutfit } from "@/lib/fashion/generator";
import { improveSchema } from "@/lib/validation";
import { carrySavedState, getOwnedOutfit, loadStyleContext, loadWardrobe, persistOutfit, serializeOutfit, toEngineItem } from "@/lib/wardrobe";

/** "Improve this outfit" / "Make it more formal | casual | expensive | minimalist". */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const o = await getOwnedOutfit(user.id, (await params).id);
  if (!o) throw notFound("Outfit");
  const { goal } = improveSchema.parse(await readJson(req));
  const { items } = await loadWardrobe(user.id);
  const weather = ((o.context ?? {}) as { weather?: never }).weather ?? null;
  const ctx = await loadStyleContext(user.id, { occasion: o.occasion, styles: o.styles, weather });
  const r = improveOutfit(items, o.items.map((oi) => toEngineItem(oi.item)), ctx, goal);
  if (!r.changes.length) {
    return { outfit: serializeOutfit(o), changes: [], before: r.before, after: r.after, message: "This is already the strongest version your wardrobe allows for that goal." };
  }
  const created = await persistOutfit(user.id, r.outfit, { source: `engine:${goal}`, occasion: goal === "more-formal" || goal === "more-casual" ? null : o.occasion, weather });
  const shownId = await carrySavedState(user.id, o, created);
  const saved = (await getOwnedOutfit(user.id, shownId))!;
  return { outfit: serializeOutfit(saved), changes: r.changes, before: Math.round(r.before), after: Math.round(r.after) };
});
