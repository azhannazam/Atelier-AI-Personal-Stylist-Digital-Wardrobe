/**
 * Differentiator A — Wardrobe Intelligence.
 * Enumerates every core combination the user can make, measures how versatile each
 * item is, finds underused pieces, maps style coverage and detects gaps/imbalances.
 */
import { getColor, NAMED_COLORS } from "./colors";
import { scoreOutfit, styleAffinity } from "./compatibility";
import { STYLES } from "./styles";
import { CATEGORIES, getSubcategory, roleForCategory } from "./taxonomy";
import type { EngineItem, OutfitPiece, StyleContext } from "./types";

/** An outfit core at or above this score is considered a genuinely good combination. */
export const GOOD_OUTFIT_THRESHOLD = 70;
const MAX_CORES = 25000;

export interface CoreCombo {
  ids: string[];
  score: number;
}

export function enumerateCores(items: EngineItem[], ctx: StyleContext = {}): CoreCombo[] {
  const tops = items.filter((i) => i.category === "tops" && !getSubcategory(i.subcategory)?.onePiece);
  const onePieces = items.filter((i) => i.category === "tops" && getSubcategory(i.subcategory)?.onePiece);
  const bottoms = items.filter((i) => i.category === "bottoms");
  const shoes: (EngineItem | null)[] = items.filter((i) => i.category === "shoes");
  if (!shoes.length) shoes.push(null);
  const out: CoreCombo[] = [];
  const push = (pieces: OutfitPiece[]) => {
    if (out.length >= MAX_CORES) return;
    out.push({ ids: pieces.map((p) => p.item.id), score: scoreOutfit(pieces, ctx).total });
  };
  for (const t of tops) for (const b of bottoms) for (const s of shoes) {
    const p: OutfitPiece[] = [{ item: t, role: "top" }, { item: b, role: "bottom" }];
    if (s) p.push({ item: s, role: "shoes" });
    push(p);
  }
  for (const o of onePieces) for (const s of shoes) {
    const p: OutfitPiece[] = [{ item: o, role: "top" }];
    if (s) p.push({ item: s, role: "shoes" });
    push(p);
  }
  return out;
}

export interface ItemVersatility {
  id: string;
  name: string;
  category: string;
  goodCombos: number;
  /** 0–100 relative to the item's theoretical maximum */
  versatility: number;
  wearCount: number;
  underused: boolean;
  bestPartners: string[];
}

export interface StyleCoverage {
  key: string;
  label: string;
  outfits: number;
  bestScore: number;
}

export interface WardrobeGap {
  kind: "missing-category" | "imbalance" | "formality" | "color" | "orphan" | "season";
  severity: "high" | "medium" | "low";
  message: string;
}

export interface WardrobeReport {
  totalItems: number;
  totalCombos: number;
  goodCombos: number;
  categoryCounts: Record<string, number>;
  items: ItemVersatility[];
  underused: ItemVersatility[];
  orphans: ItemVersatility[];
  styleCoverage: StyleCoverage[];
  colorBalance: { name: string; label: string; hex: string; count: number; neutral: boolean }[];
  neutralRatio: number;
  formalityDistribution: Record<number, number>;
  gaps: WardrobeGap[];
  topCombos: CoreCombo[];
}

export function analyseWardrobe(items: EngineItem[], ctx: StyleContext = {}): WardrobeReport {
  const active = items;
  const combos = enumerateCores(active, ctx);
  const good = combos.filter((c) => c.score >= GOOD_OUTFIT_THRESHOLD);
  const byId = new Map(active.map((i) => [i.id, i]));

  const categoryCounts: Record<string, number> = Object.fromEntries(CATEGORIES.map((c) => [c.id, 0]));
  for (const i of active) categoryCounts[i.category] = (categoryCounts[i.category] ?? 0) + 1;

  // --- Versatility of core items ---
  const goodCount = new Map<string, number>();
  const partners = new Map<string, Map<string, number>>();
  for (const c of good) for (const id of c.ids) {
    goodCount.set(id, (goodCount.get(id) ?? 0) + 1);
    const m = partners.get(id) ?? new Map<string, number>();
    for (const other of c.ids) if (other !== id) m.set(other, (m.get(other) ?? 0) + 1);
    partners.set(id, m);
  }
  const nTops = active.filter((i) => i.category === "tops" && !getSubcategory(i.subcategory)?.onePiece).length;
  const nBottoms = categoryCounts.bottoms ?? 0;
  const nShoes = Math.max(1, categoryCounts.shoes ?? 0);
  const maxFor = (it: EngineItem) => {
    if (it.category === "tops") return getSubcategory(it.subcategory)?.onePiece ? nShoes : nBottoms * nShoes;
    if (it.category === "bottoms") return nTops * nShoes;
    if (it.category === "shoes") return nTops * nBottoms + active.filter((i) => getSubcategory(i.subcategory)?.onePiece).length;
    return 0;
  };

  // --- Versatility of add-on items (outerwear, accessories…): how many good cores they keep good or improve
  const addOnCount = new Map<string, number>();
  const sampleGood = good.slice().sort((a, b) => b.score - a.score).slice(0, 300);
  const addOns = active.filter((i) => !["tops", "bottoms", "shoes"].includes(i.category));
  for (const add of addOns) {
    let n = 0;
    const role = roleForCategory(add.category);
    for (const c of sampleGood) {
      const pieces: OutfitPiece[] = c.ids.map((id) => ({ item: byId.get(id)!, role: roleForCategory(byId.get(id)!.category) }));
      const withAdd = scoreOutfit([...pieces, { item: add, role }], ctx).total;
      if (withAdd >= c.score - 0.5 && withAdd >= GOOD_OUTFIT_THRESHOLD) n++;
    }
    addOnCount.set(add.id, n);
  }

  const itemsOut: ItemVersatility[] = active.map((it) => {
    const isCore = ["tops", "bottoms", "shoes"].includes(it.category);
    const count = isCore ? goodCount.get(it.id) ?? 0 : addOnCount.get(it.id) ?? 0;
    const max = isCore ? maxFor(it) : Math.max(1, sampleGood.length);
    const versatility = max ? Math.round((count / max) * 100) : 0;
    const p = [...(partners.get(it.id) ?? new Map()).entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
    return { id: it.id, name: it.name, category: it.category, goodCombos: count, versatility, wearCount: it.wearCount ?? 0, underused: false, bestPartners: p };
  });

  const avgWear = active.reduce((s, i) => s + (i.wearCount ?? 0), 0) / Math.max(active.length, 1);
  for (const iv of itemsOut) iv.underused = iv.versatility >= 25 && iv.wearCount <= Math.max(1, avgWear * 0.5);
  const underused = itemsOut.filter((i) => i.underused).sort((a, b) => b.versatility - a.versatility).slice(0, 6);
  const orphans = itemsOut.filter((i) => ["tops", "bottoms", "shoes"].includes(i.category) && i.goodCombos <= 1);

  // --- Style coverage: how many good outfits express each aesthetic ---
  const styleCoverage: StyleCoverage[] = STYLES.map((st) => {
    let n = 0, best = 0;
    for (const c of good) {
      const aff = c.ids.reduce((s, id) => s + styleAffinity(byId.get(id)!, st), 0) / c.ids.length;
      if (aff >= 0.62) { n++; best = Math.max(best, Math.round(aff * 100)); }
    }
    return { key: st.key, label: st.label, outfits: n, bestScore: best };
  }).sort((a, b) => b.outfits - a.outfits);

  // --- Colour balance ---
  const colorCounts = new Map<string, number>();
  for (const i of active) colorCounts.set(i.primaryColor, (colorCounts.get(i.primaryColor) ?? 0) + 1);
  const colorBalance = [...colorCounts.entries()]
    .map(([name, count]) => {
      const c = getColor(name) ?? NAMED_COLORS.find((x) => x.name === "grey")!;
      return { name, label: c.label, hex: c.hex, count, neutral: c.neutral };
    })
    .sort((a, b) => b.count - a.count);
  const neutralCount = colorBalance.filter((c) => c.neutral).reduce((s, c) => s + c.count, 0);
  const neutralRatio = active.length ? neutralCount / active.length : 0;

  const formalityDistribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const i of active.filter((x) => ["tops", "bottoms", "shoes", "outerwear"].includes(x.category))) formalityDistribution[i.formality]++;

  const gaps = detectGaps(active, categoryCounts, neutralRatio, formalityDistribution, orphans);

  return {
    totalItems: active.length,
    totalCombos: combos.length,
    goodCombos: good.length,
    categoryCounts,
    items: itemsOut.sort((a, b) => b.versatility - a.versatility),
    underused,
    orphans,
    styleCoverage,
    colorBalance,
    neutralRatio,
    formalityDistribution,
    gaps,
    topCombos: good.sort((a, b) => b.score - a.score).slice(0, 12),
  };
}

function detectGaps(
  items: EngineItem[],
  counts: Record<string, number>,
  neutralRatio: number,
  formality: Record<number, number>,
  orphans: ItemVersatility[],
): WardrobeGap[] {
  const gaps: WardrobeGap[] = [];
  const name = (id: string) => CATEGORIES.find((c) => c.id === id)?.name.toLowerCase() ?? id;
  for (const core of ["tops", "bottoms", "shoes"]) {
    if (!counts[core]) gaps.push({ kind: "missing-category", severity: "high", message: `No ${name(core)} yet — outfits can't be completed without them.` });
  }
  const tops = counts.tops ?? 0, bottoms = counts.bottoms ?? 0;
  if (tops && bottoms) {
    if (bottoms >= tops * 2) gaps.push({ kind: "imbalance", severity: "medium", message: `You have ${bottoms} bottoms but only ${tops} tops — a few versatile tops would multiply your outfits.` });
    if (tops >= bottoms * 3) gaps.push({ kind: "imbalance", severity: "medium", message: `You have ${tops} tops but only ${bottoms} bottoms — one neutral trouser could pair with most of them.` });
  }
  if (!counts.outerwear) gaps.push({ kind: "missing-category", severity: "low", message: "No outerwear — a light overshirt or blazer adds a layer to many outfits." });
  if (!counts.accessories) gaps.push({ kind: "missing-category", severity: "low", message: "No accessories — a belt or watch is an easy way to finish outfits." });

  const smart = (formality[3] ?? 0) + (formality[4] ?? 0) + (formality[5] ?? 0);
  const casual = (formality[1] ?? 0) + (formality[2] ?? 0);
  if (items.length >= 6 && smart <= 1) gaps.push({ kind: "formality", severity: "medium", message: "Very few smart-casual or business pieces — you may struggle to dress for work or events." });
  if (items.length >= 6 && casual <= 1) gaps.push({ kind: "formality", severity: "low", message: "Almost everything is formal — a couple of relaxed basics would help on weekends." });

  if (items.length >= 6 && neutralRatio < 0.45) gaps.push({ kind: "color", severity: "medium", message: "Fewer than half your pieces are neutral, which makes combinations harder. Neutral basics act as glue." });
  if (items.length >= 8 && neutralRatio > 0.92) gaps.push({ kind: "color", severity: "low", message: "Your wardrobe is almost all neutral — one accent colour piece could add personality." });

  const shoes = items.filter((i) => i.category === "shoes");
  if (shoes.length && !shoes.some((s) => s.formality >= 3)) gaps.push({ kind: "formality", severity: "medium", message: "No smart shoes (e.g. loafers or leather shoes) for dressier occasions." });
  if (shoes.length && !shoes.some((s) => s.formality <= 2)) gaps.push({ kind: "formality", severity: "low", message: "No casual shoes such as clean sneakers." });

  for (const o of orphans.slice(0, 3)) gaps.push({ kind: "orphan", severity: "low", message: `"${o.name}" is hard to combine with what you own — consider pieces that complement it.` });
  return gaps;
}
