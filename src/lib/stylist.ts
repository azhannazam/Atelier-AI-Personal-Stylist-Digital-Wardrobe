import { badRequest } from "@/lib/errors";
import "server-only";
import { db } from "@/lib/db";
import { generateOutfits, type GenerateOptions } from "@/lib/fashion/generator";
import { applyDeltas, feedbackDeltas, type FeedbackInput } from "@/lib/fashion/personalization";
import { getSubcategory } from "@/lib/fashion/taxonomy";
import type { StyleContext, WeatherContext } from "@/lib/fashion/types";
import { getDailyForecast, getWeather } from "@/lib/services/weather";
import { loadStyleContext, loadWardrobe, persistOutfit, serializeOutfit, startOfDayUTC, type OutfitWithItems } from "@/lib/wardrobe";

export interface GenerateInput {
  occasion?: string | null;
  styles?: string[];
  colors?: string[];
  mustInclude?: string[];
  excludeSignatures?: string[];
  mode?: "best" | "surprise";
  count?: number;
  comfort?: number;
  formality?: number | null;
  weather?: WeatherContext | null;
  aroundDate?: Date;
  source?: string;
}

export function wardrobeReadiness(items: { category: string; subcategory: string }[]) {
  const has = (c: string) => items.some((i) => i.category === c);
  const onePiece = items.some((i) => getSubcategory(i.subcategory)?.onePiece);
  const missing: string[] = [];
  if (!has("tops")) missing.push("a top");
  if (!has("bottoms") && !onePiece) missing.push("a bottom (or a dress)");
  if (!has("shoes")) missing.push("a pair of shoes");
  return { ready: has("tops") && (has("bottoms") || onePiece), missing };
}

/** Generate, persist and serialise outfits for a user. Single code path for every feature. */
export async function generateForUser(userId: string, input: GenerateInput) {
  const { items } = await loadWardrobe(userId);
  const readiness = wardrobeReadiness(items);
  if (input.mustInclude?.some((id) => !items.some((i) => i.id === id))) {
    throw badRequest("The item you asked to include isn't in your confirmed wardrobe (it may still need review, or was archived).");
  }
  const ctx: StyleContext = await loadStyleContext(
    userId,
    {
      occasion: input.occasion ?? null,
      styles: input.styles ?? [],
      colorPreference: input.colors ?? [],
      weather: input.weather ?? null,
      targetFormality: input.formality ?? null,
      ...(input.comfort ? { comfortPriority: input.comfort } : {}),
    },
    input.aroundDate,
  );
  // Outfits the user disliked never come back as suggestions (unless they force an item in them).
  const disliked = await db.outfit.findMany({ where: { userId, rating: -1 }, select: { signature: true }, take: 500 });
  const opts: GenerateOptions = {
    count: input.count ?? 3,
    mode: input.mode ?? "best",
    mustInclude: input.mustInclude ?? [],
    excludeSignatures: [...(input.excludeSignatures ?? []), ...disliked.map((d) => d.signature)],
    seed: input.mode === "surprise" ? Math.floor(Math.random() * 1e9) : (input.excludeSignatures?.length ?? 0) + 1,
  };
  const generated = readiness.ready ? generateOutfits(items, ctx, opts) : [];
  const saved: OutfitWithItems[] = [];
  for (const g of generated) {
    saved.push(await persistOutfit(userId, g, {
      source: input.source ?? (input.mode === "surprise" ? "engine:surprise" : "engine"),
      occasion: input.occasion,
      weather: input.weather,
      request: { styles: input.styles ?? [], colors: input.colors ?? [], mode: input.mode ?? "best" },
    }));
  }
  return { outfits: saved.map(serializeOutfit), readiness, itemCount: items.length };
}

/** Resolve weather from explicit coordinates or the profile's saved location. */
export async function weatherForUser(userId: string, lat?: number | null, lon?: number | null) {
  if (lat != null && lon != null && Number.isFinite(lat) && Number.isFinite(lon)) return getWeather(lat, lon);
  const p = await db.userProfile.findUnique({ where: { userId }, select: { latitude: true, longitude: true, city: true } });
  if (p?.latitude != null && p.longitude != null) return getWeather(p.latitude, p.longitude, p.city ?? undefined);
  return null;
}

/** Daily forecast for planner days, from explicit coordinates or the profile's saved location. */
export async function forecastForUser(userId: string, lat?: number | null, lon?: number | null) {
  if (lat != null && lon != null && Number.isFinite(lat) && Number.isFinite(lon)) return getDailyForecast(lat, lon);
  const p = await db.userProfile.findUnique({ where: { userId }, select: { latitude: true, longitude: true, city: true } });
  if (p?.latitude != null && p.longitude != null) return getDailyForecast(p.latitude, p.longitude, p.city ?? undefined);
  return {};
}

/** Persist feedback-derived preference weights (clamped). */
export async function learnFromFeedback(userId: string, input: FeedbackInput) {
  const deltas = feedbackDeltas(input);
  const keys = Object.keys(deltas);
  if (!keys.length) return;
  const existing = await db.fashionPreference.findMany({ where: { userId, key: { in: keys } } });
  const next = applyDeltas(Object.fromEntries(existing.map((e) => [e.key, e.weight])), deltas);
  await db.$transaction(
    keys.map((key) => db.fashionPreference.upsert({
      where: { userId_key: { userId, key } },
      create: { userId, key, weight: next[key] },
      update: { weight: next[key] },
    })),
  );
}

export function feedbackInputFor(outfit: OutfitWithItems, type: FeedbackInput["type"]): FeedbackInput {
  return {
    type,
    itemIds: outfit.items.map((i) => i.itemId),
    coreItemIds: outfit.items.filter((i) => ["top", "bottom", "shoes", "outerwear"].includes(i.role)).map((i) => i.itemId),
    styles: outfit.styles,
    colors: outfit.items.filter((i) => ["top", "bottom", "outerwear"].includes(i.role)).map((i) => i.item.primaryColor),
  };
}

/** Record that an outfit was worn on a date (idempotent per outfit/day). */
/** Reverse markWorn: remove the history entry and roll back wear counts / last-worn dates. */
export async function unmarkWorn(userId: string, outfit: OutfitWithItems, date: Date) {
  const day = startOfDayUTC(date);
  const existing = await db.outfitHistory.findUnique({ where: { userId_outfitId_wornOn: { userId, outfitId: outfit.id, wornOn: day } } });
  await db.weeklyPlanEntry.updateMany({ where: { userId, date: day, outfitId: outfit.id }, data: { worn: false } });
  if (!existing) return false;
  const itemIds = outfit.items.map((i) => i.itemId);
  await db.$transaction([
    db.outfitHistory.delete({ where: { id: existing.id } }),
    db.wardrobeItem.updateMany({ where: { userId, id: { in: itemIds }, wearCount: { gt: 0 } }, data: { wearCount: { decrement: 1 } } }),
  ]);
  // Recompute last-worn dates from the remaining history.
  for (const itemId of itemIds) {
    const last = await db.outfitHistory.findFirst({ where: { userId, outfit: { items: { some: { itemId } } } }, orderBy: { wornOn: "desc" }, select: { wornOn: true } });
    await db.wardrobeItem.updateMany({ where: { userId, id: itemId }, data: { lastWornAt: last?.wornOn ?? null } });
  }
  return true;
}

export async function markWorn(userId: string, outfit: OutfitWithItems, date: Date, source: string) {
  const day = startOfDayUTC(date);
  const existing = await db.outfitHistory.findUnique({ where: { userId_outfitId_wornOn: { userId, outfitId: outfit.id, wornOn: day } } });
  if (existing) return existing;
  const [entry] = await db.$transaction([
    db.outfitHistory.create({ data: { userId, outfitId: outfit.id, wornOn: day, source } }),
    db.wardrobeItem.updateMany({ where: { userId, id: { in: outfit.items.map((i) => i.itemId) } }, data: { wearCount: { increment: 1 }, lastWornAt: day } }),
    db.userFeedback.create({ data: { userId, outfitId: outfit.id, type: "wear" } }),
  ]);
  await db.weeklyPlanEntry.updateMany({ where: { userId, date: day, outfitId: outfit.id }, data: { worn: true } });
  await learnFromFeedback(userId, feedbackInputFor(outfit, "wear"));
  return entry;
}
