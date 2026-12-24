/**
 * Component 3 — Outfit Recommendation Engine.
 * Builds candidate outfits from the user's real wardrobe, scores them with the
 * compatibility engine and returns a diverse, ranked set with alternatives.
 */
import { getColor } from "./colors";
import { scoreOutfit, signatureOf, styleAffinity, targetFormalityFor } from "./compatibility";
import { getOccasion, getStyle, STYLES, type StyleProfile } from "./styles";
import { getSubcategory, roleForCategory, ROLE_ORDER, type OutfitRole } from "./taxonomy";
import type { Alternative, EngineItem, GeneratedOutfit, OutfitPiece, StyleContext } from "./types";
import { isSunny, tempBand } from "./weather";

export interface GenerateOptions {
  count?: number;
  mode?: "best" | "surprise";
  /** items that must appear in every outfit */
  mustInclude?: string[];
  /** never use these items */
  excludeItemIds?: string[];
  /** do not return these signatures (e.g. already shown) */
  excludeSignatures?: string[];
  /** deterministic randomness for "surprise" and tie-breaking */
  seed?: number;
  /** include optional accessories */
  accessorize?: boolean;
}

const BELTABLE = new Set(["trousers", "chinos", "jeans", "linen-trousers", "tailored-shorts"]);

/** Mulberry32 PRNG — small, deterministic, good enough for sampling. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function piecesOf(items: EngineItem[]): OutfitPiece[] {
  return items.map((item) => ({ item, role: roleForCategory(item.category) }));
}

function byRole(items: EngineItem[]) {
  const m = new Map<OutfitRole, EngineItem[]>();
  for (const it of items) {
    const r = roleForCategory(it.category);
    if (!m.has(r)) m.set(r, []);
    m.get(r)!.push(it);
  }
  return m;
}

/** Quick per-item suitability used for pruning before combinatorial search. */
function itemSuitability(item: EngineItem, ctx: StyleContext): number {
  let s = 0.5;
  const styles = (ctx.styles?.length ? ctx.styles : ctx.profileStyles ?? []).map(getStyle).filter(Boolean) as StyleProfile[];
  if (styles.length) s = Math.max(...styles.map((st) => styleAffinity(item, st)));
  const target = targetFormalityFor(ctx);
  if (target !== null) s -= 0.12 * Math.max(0, Math.abs(item.formality - target) - 0.5);
  const occ = getOccasion(ctx.occasion);
  if (occ?.avoid.includes(item.subcategory)) s -= 0.6;
  if (ctx.weather) {
    const band = tempBand(ctx.weather.apparentC ?? ctx.weather.temperatureC);
    if ((band === "hot" || band === "warm") && item.warmth >= 4) s -= 0.35;
    if ((band === "cold" || band === "cool") && item.category !== "accessories" && item.warmth <= 1 && item.category !== "shoes") s -= 0.15;
  }
  if (ctx.dislikedColors?.includes(item.primaryColor)) s -= 0.4;
  if (ctx.favoriteColors?.includes(item.primaryColor)) s += 0.05;
  if (ctx.colorPreference?.includes(item.primaryColor)) s += 0.12;
  s += 0.1 * Math.tanh((ctx.preferences?.[`item:${item.id}`] ?? 0) / 2);
  const recent = ctx.recentItemDays?.[item.id];
  if (recent !== undefined && recent < 3) s -= 0.08 * (3 - recent);
  return s;
}

function topK(list: EngineItem[], ctx: StyleContext, k: number, forced: Set<string>, jitter?: () => number) {
  const scored = list.map((it) => ({ it, s: itemSuitability(it, ctx) + (jitter ? jitter() * 0.15 : 0) }));
  scored.sort((a, b) => b.s - a.s);
  const out = scored.slice(0, k).map((x) => x.it);
  for (const it of list) if (forced.has(it.id) && !out.includes(it)) out.push(it);
  return out;
}

/** Infer the 1–2 aesthetics an outfit expresses best. */
export function inferStyles(pieces: OutfitPiece[], requested?: string[]): string[] {
  const candidates = requested?.length ? (requested.map(getStyle).filter(Boolean) as StyleProfile[]) : STYLES;
  const ranked = candidates
    .map((st) => ({ key: st.key, s: pieces.reduce((acc, p) => acc + styleAffinity(p.item, st) * (["top", "bottom", "shoes", "outerwear"].includes(p.role) ? 1 : 0.3), 0) }))
    .sort((a, b) => b.s - a.s);
  if (!ranked.length) return [];
  const out = [ranked[0].key];
  if (ranked[1] && ranked[1].s >= ranked[0].s * 0.95) out.push(ranked[1].key);
  return out;
}

/** Deterministic, descriptive outfit name, e.g. "Navy & Cream Smart Casual". */
export function nameOutfit(pieces: OutfitPiece[], styles: string[]): string {
  const main = pieces
    .filter((p) => ["top", "bottom", "outerwear"].includes(p.role))
    .map((p) => getColor(p.item.primaryColor)?.label.split(" /")[0] ?? p.item.primaryColor);
  const uniq = [...new Set(main)];
  const style = getStyle(styles[0])?.label ?? "Everyday";
  if (uniq.length === 1) return `Tonal ${uniq[0]} ${style}`;
  return `${uniq.slice(0, 2).join(" & ")} ${style}`;
}

function sortPieces(pieces: OutfitPiece[]) {
  return [...pieces].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
}

/** Greedily add outerwear and accessories only when they improve the outfit. */
function complete(core: OutfitPiece[], pools: Map<OutfitRole, EngineItem[]>, ctx: StyleContext, forced: Set<string>, accessorize: boolean): OutfitPiece[] {
  let best = core;
  let bestScore = scoreOutfit(best, ctx).total;

  const tryAdd = (role: OutfitRole, candidates: EngineItem[], minGain: number) => {
    let chosen: OutfitPiece[] | null = null;
    let chosenScore = bestScore + minGain;
    for (const it of candidates) {
      if (best.some((p) => p.item.id === it.id)) continue;
      const next = [...best, { item: it, role }];
      const sc = scoreOutfit(next, ctx).total;
      if (sc > chosenScore || forced.has(it.id)) { chosen = next; chosenScore = forced.has(it.id) ? Infinity : sc; }
    }
    if (chosen) { best = chosen; bestScore = scoreOutfit(best, ctx).total; }
  };

  const outer = pools.get("outerwear") ?? [];
  if (outer.length && !best.some((p) => p.role === "outerwear")) {
    // Formal occasions expect tailoring: accept a blazer/suit jacket even at a small score cost
    // (weather scoring still blocks it when it's genuinely too hot).
    const tailoring = (targetFormalityFor(ctx) ?? 0) >= 4 ? outer.filter((o) => ["blazer", "suit-jacket"].includes(o.subcategory)) : [];
    if (tailoring.length) tryAdd("outerwear", tailoring, -2.5);
    if (!best.some((p) => p.role === "outerwear")) tryAdd("outerwear", topK(outer, ctx, 6, forced), 0.2);
  }
  if (!accessorize) return best;

  const bottom = best.find((p) => p.role === "bottom")?.item;
  const accessories = pools.get("accessory") ?? [];
  const belts = accessories.filter((a) => a.subcategory === "belt");
  if (belts.length && bottom && BELTABLE.has(bottom.subcategory)) tryAdd("accessory", belts, 0);
  const watches = accessories.filter((a) => a.subcategory === "watch");
  if (watches.length) tryAdd("accessory", watches, 0);
  const jewellery = accessories.filter((a) => !["belt", "watch", "tie"].includes(a.subcategory));
  if (jewellery.length) tryAdd("accessory", topK(jewellery, ctx, 4, forced), 0.3);
  const ties = accessories.filter((a) => a.subcategory === "tie");
  if (ties.length && (targetFormalityFor(ctx) ?? 0) >= 4.5) tryAdd("accessory", ties, -0.5);

  const sunny = ctx.weather ? isSunny(ctx.weather.weatherCode, ctx.weather.isDay) : false;
  // Sunglasses only when the forecast is actually sunny and the occasion isn't formal.
  const formalTarget = (targetFormalityFor(ctx) ?? 0) >= 4;
  const eyewear = (pools.get("eyewear") ?? []).filter((e) => e.subcategory !== "sunglasses" || (sunny && !formalTarget));
  if (eyewear.length) tryAdd("eyewear", eyewear, 0.3);
  const head = pools.get("headwear") ?? [];
  const hijabs = head.filter((h) => h.subcategory === "hijab");
  // A modest-style user who owns a hijab gets one coordinated to the outfit (even at a small score cost).
  if (hijabs.length && isModest(ctx)) tryAdd("headwear", hijabs, -5);
  const otherHead = head.filter((h) => h.subcategory !== "hijab");
  if (otherHead.length && !best.some((p) => p.role === "headwear")) tryAdd("headwear", topK(otherHead, ctx, 4, forced), 0.4);
  const bags = pools.get("bag") ?? [];
  if (bags.length) tryAdd("bag", topK(bags, ctx, 4, forced), 0.2);

  // Forced items that were not yet placed
  for (const id of forced) {
    if (best.some((p) => p.item.id === id)) continue;
    for (const [role, list] of pools) {
      const it = list.find((x) => x.id === id);
      if (it) best = [...best, { item: it, role }];
    }
  }
  return best;
}

function buildOutfit(pieces: OutfitPiece[], ctx: StyleContext, pools: Map<OutfitRole, EngineItem[]>): GeneratedOutfit {
  const sorted = sortPieces(pieces);
  const score = scoreOutfit(sorted, ctx);
  const styles = inferStyles(sorted, ctx.styles);
  return {
    name: nameOutfit(sorted, styles),
    pieces: sorted,
    score,
    signature: signatureOf(sorted.map((p) => p.item.id)),
    styles,
    alternatives: findAlternatives(sorted, pools, ctx, score.total),
  };
}

export function findAlternatives(pieces: OutfitPiece[], pools: Map<OutfitRole, EngineItem[]>, ctx: StyleContext, baseScore: number): Alternative[] {
  const alts: Alternative[] = [];
  for (const role of ["top", "bottom", "shoes", "outerwear"] as OutfitRole[]) {
    const current = pieces.find((p) => p.role === role);
    if (!current) continue;
    const isOnePiece = role === "top" && getSubcategory(current.item.subcategory)?.onePiece;
    let best: Alternative | null = null;
    for (const cand of pools.get(role) ?? []) {
      if (cand.id === current.item.id) continue;
      if (isOnePiece !== !!getSubcategory(cand.subcategory)?.onePiece) continue;
      const next = pieces.map((p) => (p.role === role ? { item: cand, role } : p));
      const sc = scoreOutfit(next, ctx).total;
      if (sc >= baseScore - 8 && (!best || sc > best.score)) {
        best = {
          role, replaceId: current.item.id, withId: cand.id, withName: cand.name, score: sc,
          note: sc >= baseScore
            ? `Swap the ${current.item.name.toLowerCase()} for your ${cand.name.toLowerCase()} — scores even higher.`
            : `Swap the ${current.item.name.toLowerCase()} for your ${cand.name.toLowerCase()} for a different take.`,
        };
      }
    }
    if (best) alts.push(best);
  }
  return alts.sort((a, b) => b.score - a.score).slice(0, 3);
}

const MODEST_EXCLUDE = new Set(["tank-top", "shorts", "tailored-shorts"]);
function isModest(ctx: StyleContext) {
  return [...(ctx.styles ?? []), ...(ctx.profileStyles ?? [])].includes("modest");
}

export function generateOutfits(wardrobe: EngineItem[], ctx: StyleContext, opts: GenerateOptions = {}): GeneratedOutfit[] {
  const count = opts.count ?? 3;
  const mode = opts.mode ?? "best";
  const random = rng(opts.seed ?? 1);
  const excluded = new Set(opts.excludeItemIds ?? []);
  const forced = new Set(opts.mustInclude ?? []);
  // Modest dressing is a hard preference: never suggest revealing pieces unless the user forces one in.
  const modest = isModest(ctx);
  const items = wardrobe.filter((i) => !excluded.has(i.id) && (!modest || forced.has(i.id) || !MODEST_EXCLUDE.has(i.subcategory)));
  const pools = byRole(items);

  const tops = pools.get("top") ?? [];
  const bottoms = pools.get("bottom") ?? [];
  const shoes = pools.get("shoes") ?? [];
  const twoPieceTops = tops.filter((t) => !getSubcategory(t.subcategory)?.onePiece);
  const onePieces = tops.filter((t) => getSubcategory(t.subcategory)?.onePiece);
  if (!tops.length || (!bottoms.length && !onePieces.length)) return [];

  const jitter = mode === "surprise" ? random : undefined;
  const K = mode === "surprise" ? 9 : 8;
  const T = topK(twoPieceTops, ctx, K, forced, jitter);
  const B = topK(bottoms, ctx, K, forced, jitter);
  const S = shoes.length ? topK(shoes, ctx, 6, forced, jitter) : [null];
  const O = topK(onePieces, ctx, 4, forced, jitter);

  // Forced core items restrict the corresponding slot
  const forcedIn = (list: (EngineItem | null)[]) => {
    const f = list.filter((x) => x && forced.has(x.id));
    return f.length ? f : list;
  };
  const cores: OutfitPiece[][] = [];
  for (const t of forcedIn(T)) for (const b of forcedIn(B)) for (const s of forcedIn(S)) {
    const p: OutfitPiece[] = [{ item: t!, role: "top" }, { item: b!, role: "bottom" }];
    if (s) p.push({ item: s, role: "shoes" });
    cores.push(p);
  }
  for (const o of forcedIn(O)) for (const s of forcedIn(S)) {
    const p: OutfitPiece[] = [{ item: o!, role: "top" }];
    if (s) p.push({ item: s, role: "shoes" });
    cores.push(p);
  }

  // Keep only cores containing every forced core item (falls back to all cores if impossible)
  const forcedCore = [...forced].filter((id) => [...T, ...B, ...O, ...S].some((x) => x?.id === id));
  const withForced = cores.filter((c) => forcedCore.every((id) => c.some((p) => p.item.id === id)));
  const validCores = withForced.length ? withForced : cores;

  const scoredCores = validCores
    .map((c) => ({ c, s: scoreOutfit(c, ctx).total + (jitter ? random() * 6 : 0) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, mode === "surprise" ? 40 : 24);

  const excludeSig = new Set(opts.excludeSignatures ?? []);
  const completed = scoredCores
    .map(({ c }) => buildOutfit(complete(c, pools, ctx, forced, opts.accessorize ?? true), ctx, pools))
    .filter((o) => !excludeSig.has(o.signature));
  const pool = completed.length ? completed : scoredCores.map(({ c }) => buildOutfit(c, ctx, pools));

  return selectDiverse(pool, count, mode, random);
}

function overlap(a: GeneratedOutfit, b: GeneratedOutfit) {
  const coreA = a.pieces.filter((p) => ["top", "bottom", "shoes"].includes(p.role)).map((p) => p.item.id);
  const coreB = new Set(b.pieces.filter((p) => ["top", "bottom", "shoes"].includes(p.role)).map((p) => p.item.id));
  return coreA.filter((id) => coreB.has(id)).length / Math.max(coreA.length, 1);
}

function selectDiverse(pool: GeneratedOutfit[], count: number, mode: "best" | "surprise", random: () => number) {
  const uniq = new Map<string, GeneratedOutfit>();
  for (const o of pool) if (!uniq.has(o.signature)) uniq.set(o.signature, o);
  let candidates = [...uniq.values()].sort((a, b) => b.score.total - a.score.total);
  const chosen: GeneratedOutfit[] = [];

  if (mode === "surprise" && candidates.length) {
    // Unexpected but fashionable: sample from good-enough outfits, favouring rarely worn pieces.
    const floor = Math.max(55, candidates[0].score.total - 15);
    candidates = candidates.filter((c) => c.score.total >= floor);
    while (chosen.length < count && candidates.length) {
      const weights = candidates.map((c) => {
        const rarity = c.pieces.reduce((s, p) => s + 1 / (1 + (p.item.wearCount ?? 0)), 0) / c.pieces.length;
        const div = chosen.length ? 1 - Math.max(...chosen.map((x) => overlap(c, x))) : 1;
        return Math.exp((c.score.total - candidates[0].score.total) / 8) * (0.5 + rarity) * (0.2 + div);
      });
      const total = weights.reduce((s, w) => s + w, 0);
      let r = random() * total;
      let idx = 0;
      for (; idx < weights.length - 1; idx++) { r -= weights[idx]; if (r <= 0) break; }
      chosen.push(candidates[idx]);
      candidates.splice(idx, 1);
    }
    return chosen;
  }

  while (chosen.length < count && candidates.length) {
    let bestIdx = 0, bestVal = -Infinity;
    candidates.forEach((c, i) => {
      const penalty = chosen.length ? 14 * Math.max(...chosen.map((x) => overlap(c, x))) : 0;
      const v = c.score.total - penalty;
      if (v > bestVal) { bestVal = v; bestIdx = i; }
    });
    chosen.push(candidates[bestIdx]);
    candidates.splice(bestIdx, 1);
  }
  return chosen;
}

// ---------------------------------------------------------------------------
// Editing operations
// ---------------------------------------------------------------------------

export interface ReplacementCandidate {
  item: EngineItem;
  score: number;
  delta: number;
}

/** Ranked replacements for one slot, keeping the rest of the outfit fixed. */
export function replacementCandidates(wardrobe: EngineItem[], current: EngineItem[], replaceId: string, ctx: StyleContext, limit = 8): ReplacementCandidate[] {
  const target = current.find((i) => i.id === replaceId);
  if (!target) return [];
  const role = roleForCategory(target.category);
  const pieces = piecesOf(current);
  const base = scoreOutfit(pieces, ctx).total;
  const sameRole = wardrobe.filter((i) => i.id !== replaceId && roleForCategory(i.category) === role && !current.some((c) => c.id === i.id));
  const onePiece = !!getSubcategory(target.subcategory)?.onePiece;
  return sameRole
    .filter((i) => role !== "top" || !!getSubcategory(i.subcategory)?.onePiece === onePiece)
    .map((item) => {
      const next = pieces.map((p) => (p.item.id === replaceId ? { item, role } : p));
      const score = scoreOutfit(next, ctx).total;
      return { item, score, delta: Math.round((score - base) * 10) / 10 };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export type ImproveGoal = "better" | "more-formal" | "more-casual" | "more-expensive" | "more-minimalist" | "more-colourful";

export function contextForGoal(ctx: StyleContext, goal: ImproveGoal, currentFormality: number): StyleContext {
  switch (goal) {
    case "more-formal": return { ...ctx, occasion: null, targetFormality: Math.min(5, Math.round(currentFormality) + 1) };
    case "more-casual": return { ...ctx, occasion: null, targetFormality: Math.max(1, Math.round(currentFormality) - 1) };
    case "more-expensive": return { ...ctx, styles: ["quiet-luxury", "old-money"] };
    case "more-minimalist": return { ...ctx, styles: ["minimalist"] };
    case "more-colourful": return { ...ctx, colorPreference: ["light-blue", "green", "burgundy", "mustard", "rust", "pink", "blue", "sage"] };
    default: return ctx;
  }
}

export interface ImproveResult {
  outfit: GeneratedOutfit;
  changes: string[];
  before: number;
  after: number;
}

const CORE_CATS = ["tops", "bottoms", "shoes", "outerwear"];
const avgFormality = (ps: OutfitPiece[]) => {
  const f = ps.filter((p) => CORE_CATS.includes(p.item.category)).map((p) => p.item.formality);
  return f.length ? f.reduce((a, b) => a + b, 0) / f.length : 3;
};
const accentCount = (ps: OutfitPiece[]) => new Set(ps.filter((p) => CORE_CATS.includes(p.item.category) && !getColor(p.item.primaryColor)?.neutral).map((p) => p.item.primaryColor)).size;

/**
 * Directional goals reward progress in the requested direction on top of the compatibility score,
 * so "more formal" actually moves formality even if the current outfit already scores well.
 */
function goalProgress(goal: ImproveGoal, start: OutfitPiece[], next: OutfitPiece[]) {
  switch (goal) {
    case "more-formal": return 14 * (avgFormality(next) - avgFormality(start));
    case "more-casual": return 14 * (avgFormality(start) - avgFormality(next));
    case "more-colourful": return 9 * (accentCount(next) - accentCount(start));
    case "more-minimalist": return 4 * (start.length - next.length) + 6 * (accentCount(start) - accentCount(next));
    default: return 0;
  }
}
const DIRECTIONAL: ImproveGoal[] = ["more-formal", "more-casual", "more-colourful", "more-minimalist"];

/** Local search: try swapping, adding and removing pieces until no improvement. */
export function improveOutfit(wardrobe: EngineItem[], current: EngineItem[], ctx: StyleContext, goal: ImproveGoal = "better"): ImproveResult {
  const coreF = current.filter((i) => ["tops", "bottoms", "shoes", "outerwear"].includes(i.category)).map((i) => i.formality);
  const avgF = coreF.length ? coreF.reduce((a, b) => a + b, 0) / coreF.length : 3;
  const gctx = contextForGoal(ctx, goal, avgF);
  const pools = byRole(wardrobe);
  let pieces = piecesOf(current);
  const start = pieces;
  const before = scoreOutfit(pieces, gctx).total;
  const directional = DIRECTIONAL.includes(goal);
  // Never trade away too much quality for direction.
  const floor = directional ? Math.max(62, before - 10) : before;
  const objective = (ps: OutfitPiece[], sc: number) => sc + goalProgress(goal, start, ps);
  let bestScore = before;
  let bestObj = objective(pieces, before);
  const changes: string[] = [];
  const consider = (next: OutfitPiece[], desc: string) => {
    const sc = scoreOutfit(next, gctx).total;
    if (sc < floor) return;
    const obj = objective(next, sc);
    if (obj > (bestMove?.obj ?? bestObj + 0.5)) bestMove = { pieces: next, score: sc, obj, desc };
  };
  let bestMove: { pieces: OutfitPiece[]; desc: string; score: number; obj: number } | null = null;

  for (let round = 0; round < 4; round++) {
    bestMove = null;
    // swaps
    for (const p of pieces) {
      for (const cand of pools.get(p.role) ?? []) {
        if (pieces.some((x) => x.item.id === cand.id)) continue;
        if (p.role === "top" && !!getSubcategory(cand.subcategory)?.onePiece !== !!getSubcategory(p.item.subcategory)?.onePiece) continue;
        if (p.role === "accessory" && cand.subcategory !== p.item.subcategory) continue;
        consider(pieces.map((x) => (x === p ? { item: cand, role: p.role } : x)), `Swapped ${p.item.name} → ${cand.name}`);
      }
    }
    // additions of optional pieces
    for (const role of ["outerwear", "accessory", "bag", "headwear", "eyewear"] as OutfitRole[]) {
      for (const cand of pools.get(role) ?? []) {
        if (pieces.some((x) => x.item.id === cand.id)) continue;
        if (role !== "accessory" && pieces.some((x) => x.role === role)) continue;
        if (role === "accessory" && pieces.some((x) => x.item.subcategory === cand.subcategory)) continue;
        consider([...pieces, { item: cand, role }], `Added ${cand.name}`);
      }
    }
    // removals of optional pieces
    for (const p of pieces) {
      if (["top", "bottom", "shoes"].includes(p.role)) continue;
      consider(pieces.filter((x) => x !== p), `Removed ${p.item.name}`);
    }
    const move = bestMove as { pieces: OutfitPiece[]; desc: string; score: number; obj: number } | null;
    if (!move) break;
    pieces = move.pieces;
    bestScore = move.score;
    bestObj = move.obj;
    changes.push(move.desc);
  }

  return { outfit: buildOutfit(pieces, gctx, pools), changes, before, after: bestScore };
}

/** Score an arbitrary user-composed outfit (used by manual edits and the planner). */
export function evaluate(items: EngineItem[], ctx: StyleContext, wardrobe: EngineItem[] = items): GeneratedOutfit {
  return buildOutfit(piecesOf(items), ctx, byRole(wardrobe));
}
