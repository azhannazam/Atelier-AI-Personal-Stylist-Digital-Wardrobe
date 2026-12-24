import { mergeTips } from "@/lib/fashion/explain";
import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ApiError, notFound } from "@/lib/errors";
import { evaluate } from "@/lib/fashion/generator";
import { stylistNotes } from "@/lib/services/stylist-llm";
import { getOwnedOutfit, loadStyleContext, serializeOutfit, toEngineItem } from "@/lib/wardrobe";

/** Ask the local LLM for friendly stylist notes grounded in the engine's facts. */
export const POST = route<{ id: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const o = await getOwnedOutfit(user.id, (await params).id);
  if (!o) throw notFound("Outfit");
  if (o.source.includes("llm")) return { outfit: serializeOutfit(o), cached: true };
  const weather = ((o.context ?? {}) as { weather?: never }).weather ?? null;
  const ctx = await loadStyleContext(user.id, { occasion: o.occasion, styles: o.styles, weather });
  const items = o.items.map((oi) => toEngineItem(oi.item));
  const g = evaluate(items, ctx);
  const notes = await stylistNotes(g, ctx);
  if (!notes) throw new ApiError(503, "The local AI stylist isn't available right now, so the rule-based explanation is shown instead. Start Ollama to enable AI notes.", "ai_unavailable");
  await db.outfit.update({ where: { id: o.id }, data: { name: notes.name, explanation: notes.explanation, tips: mergeTips(notes.tips, o.tips), source: `${o.source}+llm` } });
  return { outfit: serializeOutfit((await getOwnedOutfit(user.id, o.id))!) };
});
