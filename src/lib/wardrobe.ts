import "server-only";
import { Prisma, type Outfit, type OutfitItem, type WardrobeItem } from "@prisma/client";
import { db } from "@/lib/db";
import { mergeTips, templateExplanation } from "@/lib/fashion/explain";
import type { Alternative, EngineItem, GeneratedOutfit, StyleContext, WeatherContext } from "@/lib/fashion/types";
import type { CategoryId, OutfitRole } from "@/lib/fashion/taxonomy";
import { illustrationUrl } from "@/lib/fashion/illustration";
import { imageUrl } from "@/lib/storage";

export function itemImage(i: Pick<WardrobeItem, "imagePath" | "thumbPath" | "subcategory" | "primaryHex">) {
  return {
    imageUrl: imageUrl(i.imagePath) ?? illustrationUrl(i.subcategory, i.primaryHex),
    thumbUrl: imageUrl(i.thumbPath ?? i.imagePath) ?? illustrationUrl(i.subcategory, i.primaryHex),
    isIllustration: !i.imagePath,
  };
}

export function toEngineItem(i: WardrobeItem): EngineItem {
  return {
    id: i.id,
    name: i.name,
    category: i.categoryId as CategoryId,
    subcategory: i.subcategory,
    primaryColor: i.primaryColor,
    primaryHex: i.primaryHex,
    secondaryColors: i.secondaryColors,
    pattern: i.pattern,
    material: i.material,
    fit: i.fit,
    styles: i.styles,
    seasons: i.seasons,
    formality: i.formality,
    warmth: i.warmth,
    wearCount: i.wearCount,
    lastWornAt: i.lastWornAt,
  };
}

export function serializeItem(i: WardrobeItem) {
  return {
    id: i.id,
    name: i.name,
    categoryId: i.categoryId,
    subcategory: i.subcategory,
    primaryColor: i.primaryColor,
    primaryHex: i.primaryHex,
    secondaryColors: i.secondaryColors,
    pattern: i.pattern,
    material: i.material,
    fit: i.fit,
    styles: i.styles,
    seasons: i.seasons,
    formality: i.formality,
    warmth: i.warmth,
    brand: i.brand,
    notes: i.notes,
    status: i.status,
    aiSource: i.aiSource,
    bgRemoved: i.bgRemoved,
    wearCount: i.wearCount,
    lastWornAt: i.lastWornAt?.toISOString() ?? null,
    archived: i.archived,
    isSample: i.isSample,
    createdAt: i.createdAt.toISOString(),
    ...itemImage(i),
  };
}
export type ItemDTO = ReturnType<typeof serializeItem>;

/** Items the stylist may use: ready, not archived. */
export async function loadWardrobe(userId: string) {
  const rows = await db.wardrobeItem.findMany({ where: { userId, archived: false, status: "ready" }, orderBy: { createdAt: "asc" } });
  return { rows, items: rows.map(toEngineItem) };
}

const DAY = 86400_000;

export function startOfDayUTC(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function parseDate(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

/**
 * Build the StyleContext for a user: profile, learned preferences and recent wear
 * history (for repetition prevention). `aroundDate` lets the planner avoid repeating
 * items planned on neighbouring days.
 */
export async function loadStyleContext(userId: string, overrides: Partial<StyleContext> = {}, aroundDate?: Date): Promise<StyleContext> {
  const ref = aroundDate ?? new Date();
  const since = new Date(ref.getTime() - 14 * DAY);
  const until = new Date(ref.getTime() + 7 * DAY);
  const [profile, prefs, history, plans] = await Promise.all([
    db.userProfile.findUnique({ where: { userId } }),
    db.fashionPreference.findMany({ where: { userId } }),
    db.outfitHistory.findMany({ where: { userId, wornOn: { gte: since } }, include: { outfit: { include: { items: true } } } }),
    db.weeklyPlanEntry.findMany({ where: { userId, date: { gte: since, lte: until }, outfitId: { not: null } }, include: { outfit: { include: { items: true } } } }),
  ]);
  const recentItemDays: Record<string, number> = {};
  const recentSignatures: string[] = [];
  const refDay = startOfDayUTC(ref).getTime();
  const note = (date: Date, outfit: (Outfit & { items: OutfitItem[] }) | null) => {
    if (!outfit) return;
    const days = Math.abs(Math.round((startOfDayUTC(date).getTime() - refDay) / DAY));
    if (aroundDate && days === 0) return; // the day being planned itself
    recentSignatures.push(outfit.signature);
    for (const it of outfit.items) recentItemDays[it.itemId] = Math.min(recentItemDays[it.itemId] ?? 99, days);
  };
  for (const h of history) note(h.wornOn, h.outfit);
  for (const p of plans) note(p.date, p.outfit);

  return {
    favoriteColors: profile?.favoriteColors ?? [],
    dislikedColors: profile?.dislikedColors ?? [],
    preferredFit: profile?.preferredFit ?? null,
    comfortPriority: profile?.comfortPriority ?? 3,
    profileStyles: profile?.styles ?? [],
    preferences: Object.fromEntries(prefs.map((p) => [p.key, p.weight])),
    recentItemDays,
    recentSignatures,
    ...overrides,
  };
}

interface StoredScore {
  breakdown: GeneratedOutfit["score"]["breakdown"];
  reasons: string[];
  warnings: string[];
  alternatives: Alternative[];
  scheme: string;
}

/**
 * Persist a generated outfit. A previous record for the same combination is reused only when it
 * is an untouched suggestion for the same occasion; saved, rated or worn outfits are never
 * overwritten (their score, occasion and rating belong to the context they were created in).
 */
export async function persistOutfit(
  userId: string,
  g: GeneratedOutfit,
  meta: { source: string; occasion?: string | null; weather?: WeatherContext | null; request?: Record<string, unknown> },
) {
  const stored: StoredScore = { breakdown: g.score.breakdown, reasons: g.score.reasons, warnings: g.score.warnings, alternatives: g.alternatives, scheme: g.score.scheme };
  const context = { weather: meta.weather ?? null, request: meta.request ?? null } as Prisma.InputJsonValue;
  const existing = await db.outfit.findFirst({
    where: { userId, signature: g.signature, saved: false, rating: null, occasion: meta.occasion ?? null, history: { none: {} }, planEntries: { none: {} } },
    orderBy: { createdAt: "desc" },
  });
  if (existing) {
    // The record can disappear between the lookup and the update (e.g. samples removed or the
    // account deleted mid-request). In that case fall through and create a fresh one.
    const updated = await db.outfit.update({
      where: { id: existing.id },
      data: {
        score: g.score.total,
        scoreBreakdown: stored as unknown as Prisma.InputJsonValue,
        context,
        styles: g.styles,
        palette: g.score.palette,
        // keep LLM-written notes; refresh template notes
        ...(existing.source.includes("llm") ? {} : { explanation: templateExplanation(g), tips: g.score.tips, name: g.name }),
      },
      include: { items: { include: { item: true }, orderBy: { position: "asc" } } },
    }).catch((e: unknown) => {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") return null;
      throw e;
    });
    if (updated) return updated;
  }
  return db.outfit.create({
    data: {
      userId,
      name: g.name,
      styles: g.styles,
      occasion: meta.occasion ?? null,
      palette: g.score.palette,
      explanation: templateExplanation(g),
      tips: g.score.tips,
      score: g.score.total,
      scoreBreakdown: stored as unknown as Prisma.InputJsonValue,
      source: meta.source,
      context,
      signature: g.signature,
      items: { create: g.pieces.map((p, i) => ({ itemId: p.item.id, role: p.role, position: i })) },
    },
    include: { items: { include: { item: true }, orderBy: { position: "asc" } } },
  });
}

export type OutfitWithItems = Outfit & { items: (OutfitItem & { item: WardrobeItem })[] };

export function serializeOutfit(o: OutfitWithItems) {
  const s = (o.scoreBreakdown ?? {}) as Partial<StoredScore>;
  const ctx = (o.context ?? {}) as { weather?: WeatherContext | null };
  return {
    id: o.id,
    name: o.name,
    styles: o.styles,
    occasion: o.occasion,
    palette: o.palette,
    explanation: o.explanation,
    tips: mergeTips(o.tips, []),
    score: Math.round(o.score),
    breakdown: s.breakdown ?? null,
    reasons: s.reasons ?? [],
    warnings: s.warnings ?? [],
    alternatives: s.alternatives ?? [],
    scheme: s.scheme ?? null,
    source: o.source,
    saved: o.saved,
    rating: o.rating,
    weather: ctx.weather ?? null,
    createdAt: o.createdAt.toISOString(),
    items: o.items.map((oi) => ({
      id: oi.item.id,
      name: oi.item.name,
      role: oi.role as OutfitRole,
      categoryId: oi.item.categoryId,
      subcategory: oi.item.subcategory,
      primaryColor: oi.item.primaryColor,
      primaryHex: oi.item.primaryHex,
      isSample: oi.item.isSample,
      ...itemImage(oi.item),
    })),
  };
}
export type OutfitDTO = ReturnType<typeof serializeOutfit>;

/**
 * After a saved outfit is edited (swap or improve), the edited version takes its place in the
 * saved list: the original is unsaved and the edited outfit is saved. The original record is kept,
 * so planner entries and wear history that point at it still work.
 *
 * Returns the id of the outfit to show. That's usually `edited`, but if the edited combination is
 * already another saved outfit, that one is returned instead of saving a duplicate.
 * Safe under concurrent edits: only the request that actually unsaves the original carries the
 * saved state over, so two edits at once can't leave two saved versions.
 */
export async function carrySavedState(userId: string, original: { id: string; saved: boolean }, edited: { id: string; signature: string }): Promise<string> {
  if (!original.saved || original.id === edited.id) return edited.id;
  return db.$transaction(async (tx) => {
    const unsaved = await tx.outfit.updateMany({ where: { id: original.id, userId, saved: true }, data: { saved: false } });
    if (unsaved.count === 0) return edited.id; // another edit already took over the saved slot
    const existing = await tx.outfit.findFirst({ where: { userId, signature: edited.signature, saved: true, id: { not: edited.id } }, select: { id: true } });
    if (existing) return existing.id;
    await tx.outfit.updateMany({ where: { id: edited.id, userId }, data: { saved: true } });
    return edited.id;
  });
}

export async function getOwnedOutfit(userId: string, id: string) {
  return db.outfit.findFirst({ where: { id, userId }, include: { items: { include: { item: true }, orderBy: { position: "asc" } } } });
}
