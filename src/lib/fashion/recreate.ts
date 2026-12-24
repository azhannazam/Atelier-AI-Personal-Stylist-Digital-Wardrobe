/**
 * Differentiator B — "Recreate This Look".
 * Matches each item detected in a reference photo to the most similar piece the user
 * owns, assembles a coherent outfit around those matches, and explains — honestly —
 * every difference between the reference and the recreation.
 */
import { colorSimilarity, getColor, hexToLab, resolveHex } from "./colors";
import { styleAffinity } from "./compatibility";
import { generateOutfits } from "./generator";
import { retailerLinks } from "./shopping";
import { getStyle } from "./styles";
import { getSubcategory, midSentence, roleForCategory, SUBTLE_PATTERNS, type CategoryId } from "./taxonomy";
import type { EngineItem, GeneratedOutfit, StyleContext } from "./types";

export interface ReferenceItem {
  category: CategoryId;
  subcategory?: string | null;
  color: string;
  hex?: string | null;
  pattern?: string | null;
  fit?: string | null;
  material?: string | null;
  description?: string | null;
}

export interface ReferenceAnalysis {
  aesthetic: string;
  styles: string[];
  palette: { name: string; hex: string }[];
  items: ReferenceItem[];
  silhouette?: string | null;
  stylingTechniques: string[];
  formality?: number | null;
  source: "vision" | "manual" | "pixels";
}

export type RecreateModifier = "none" | "more-casual" | "more-formal" | "only-owned" | "cheaper" | "more-minimalist";

export interface MatchResult {
  ref: ReferenceItem;
  item: EngineItem | null;
  similarity: number;
  quality: "close" | "alternative" | "missing";
  note: string;
}

export interface RecreateResult {
  matches: MatchResult[];
  outfit: GeneratedOutfit | null;
  overallSimilarity: number;
  missing: { ref: ReferenceItem; label: string; links: ReturnType<typeof retailerLinks> }[];
  differences: string[];
  alternatives: GeneratedOutfit[];
  modifier: RecreateModifier;
  disclaimer: string;
}

const LOOSE = new Set(["oversized", "relaxed", "wide"]);
const PLURAL_WORDS = /(trousers|chinos|jeans|shorts|pants|joggers|sneakers|loafers|boots|shoes|sandals|heels|flats|sunglasses|spectacles|glasses|earrings|trainers|boots|socks|leggings|culottes)$/i;
const isPlural = (name: string) => PLURAL_WORDS.test(name.trim());
const be = (name: string) => (isPlural(name) ? "are" : "is");
const CATEGORY_SINGULAR: Record<string, string> = { tops: "top", bottoms: "bottom", shoes: "pair of shoes", outerwear: "jacket", accessories: "accessory", bags: "bag", headwear: "hat", eyewear: "pair of glasses" };
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function itemSimilarity(ref: ReferenceItem, item: EngineItem, styles: string[] = []): number {
  if (item.category !== ref.category) return 0;
  const refSub = ref.subcategory ? getSubcategory(ref.subcategory) : undefined;
  const itSub = getSubcategory(item.subcategory);
  let sub = 0.6;
  if (refSub) sub = refSub.id === item.subcategory ? 1 : refSub.group === itSub?.group ? 0.75 : 0.35;
  const color = colorSimilarity(resolveHex(ref.hex || ref.color), item.primaryHex);
  let pattern = 0.7;
  if (ref.pattern) pattern = ref.pattern === item.pattern ? 1 : SUBTLE_PATTERNS.has(ref.pattern) && SUBTLE_PATTERNS.has(item.pattern) ? 0.8 : 0.4;
  let fit = 0.7;
  if (ref.fit && item.fit) fit = ref.fit === item.fit ? 1 : LOOSE.has(ref.fit) === LOOSE.has(item.fit) ? 0.8 : 0.5;
  const profiles = styles.map(getStyle).filter(Boolean);
  const style = profiles.length ? Math.max(...profiles.map((p) => styleAffinity(item, p!))) : 0.6;
  return 0.34 * sub + 0.36 * color + 0.1 * pattern + 0.08 * fit + 0.12 * style;
}

/** "Cream / off-white" -> "cream": the first name reads naturally in sentences and store searches. */
function colorWord(name: string) {
  return (getColor(name)?.label ?? name).split("/")[0].trim().toLowerCase();
}

function subWord(id?: string | null) {
  return id ? midSentence((getSubcategory(id)?.label ?? id).split("/")[0].trim()) : "piece";
}

export function describeDifference(ref: ReferenceItem, item: EngineItem): string[] {
  const out: string[] = [];
  const refHex = resolveHex(ref.hex || ref.color);
  if (colorSimilarity(refHex, item.primaryHex) < 0.75) {
    const dl = hexToLab(item.primaryHex)[0] - hexToLab(refHex)[0];
    const tone = Math.abs(dl) > 12 ? (dl > 0 ? "lighter" : "darker") : "a different colour";
    out.push(`Your ${midSentence(item.name)} ${be(item.name)} ${tone === "a different colour" ? "a different colour from" : `${tone} than`} the ${colorWord(ref.color)} ${subWord(ref.subcategory)} in the reference${Math.abs(dl) > 12 ? ", so the overall look is " + (dl > 0 ? "softer" : "moodier") : ""}.`);
  }
  if (ref.subcategory && ref.subcategory !== item.subcategory) {
    out.push(`Your ${midSentence(item.name)} ${isPlural(item.name) ? "stand" : "stands"} in for the ${subWord(ref.subcategory)} — ${getSubcategory(ref.subcategory)?.group === getSubcategory(item.subcategory)?.group ? "a close substitute" : "similar role, different shape"}.`);
  }
  if (ref.fit && item.fit && ref.fit !== item.fit) { const w = subWord(ref.subcategory); out.push(`The reference ${w} ${isPlural(w) ? "look" : "looks"} ${ref.fit}; yours ${be(item.name)} ${item.fit}.`); }
  if (ref.pattern && ref.pattern !== item.pattern && !(SUBTLE_PATTERNS.has(ref.pattern) && SUBTLE_PATTERNS.has(item.pattern))) {
    out.push(`The reference uses a ${ref.pattern} pattern; your piece is ${item.pattern}.`);
  }
  return out;
}

export function recreateLook(wardrobe: EngineItem[], ref: ReferenceAnalysis, baseCtx: StyleContext = {}, modifier: RecreateModifier = "none"): RecreateResult {
  const refFormality = ref.formality ?? (ref.styles.map(getStyle).filter(Boolean).reduce((s, st) => s + (st!.formality[0] + st!.formality[1]) / 2, 0) / Math.max(1, ref.styles.filter(getStyle).length) || 3);
  let styles = ref.styles.filter((s) => getStyle(s));
  let targetFormality: number | null = Math.round(refFormality);
  if (modifier === "more-casual") targetFormality = Math.max(1, Math.round(refFormality) - 1);
  if (modifier === "more-formal") targetFormality = Math.min(5, Math.round(refFormality) + 1);
  if (modifier === "more-minimalist") styles = ["minimalist", ...styles.filter((s) => s !== "minimalist")].slice(0, 2);
  const ctx: StyleContext = { ...baseCtx, styles, targetFormality, occasion: null, colorPreference: ref.palette.map((p) => p.name) };

  // 1. Match each reference item to the best wardrobe item (no reuse)
  const used = new Set<string>();
  const matches: MatchResult[] = [];
  const ordered = [...ref.items].sort((a, b) => order(a.category) - order(b.category));
  for (const r of ordered) {
    let best: EngineItem | null = null, bestSim = 0;
    for (const it of wardrobe) {
      if (used.has(it.id)) continue;
      let sim = itemSimilarity(r, it, styles);
      if (modifier === "more-casual" || modifier === "more-formal") sim -= 0.06 * Math.abs(it.formality - (targetFormality ?? it.formality));
      if (modifier === "more-minimalist" && !SUBTLE_PATTERNS.has(it.pattern)) sim -= 0.1;
      if (sim > bestSim) { bestSim = sim; best = it; }
    }
    let quality: MatchResult["quality"] = bestSim >= 0.68 ? "close" : bestSim >= 0.5 ? "alternative" : "missing";
    // "Close" must mean close: a different garment shape or a clearly different colour is at best an alternative.
    if (quality === "close" && best) {
      const refSub = r.subcategory ? getSubcategory(r.subcategory) : undefined;
      const shapeDiffers = !!refSub && refSub.group !== getSubcategory(best.subcategory)?.group;
      const colourDiffers = colorSimilarity(resolveHex(r.hex || r.color), best.primaryHex) < 0.75;
      if (shapeDiffers || colourDiffers) quality = "alternative";
    }
    if (best && quality !== "missing") used.add(best.id);
    matches.push({
      ref: r,
      item: quality === "missing" ? null : best,
      similarity: Math.round(bestSim * 100) / 100,
      quality,
      note: quality === "close"
        ? `Your ${midSentence(best!.name)} ${be(best!.name)} a close match.`
        : quality === "alternative"
          ? `Closest you own: ${midSentence(best!.name)}.`
          : `Nothing similar in your wardrobe${best ? ` (closest: ${midSentence(best.name)}, too different)` : ""}.`,
    });
  }

  // 2. Build a coherent complete outfit around the matched pieces
  // One piece per role at most: a reference (or an edited item list) with two bottoms or two pairs of shoes
  // still yields a wearable outfit. The best-matching piece for each role is kept.
  const byRole = new Map<string, MatchResult>();
  for (const m of matches) {
    if (!m.item) continue;
    const role = roleForCategory(m.item.category);
    const prev = byRole.get(role);
    if (!prev || (role !== "accessory" && m.similarity > prev.similarity)) byRole.set(role === "accessory" ? `accessory:${m.item.id}` : role, m);
  }
  const top = byRole.get("top")?.item;
  if (top && getSubcategory(top.subcategory)?.onePiece) byRole.delete("bottom");
  const mustInclude = [...byRole.values()].map((m) => m.item!.id);
  const outfits = generateOutfits(wardrobe, ctx, { count: 3, mustInclude, seed: 7 });
  const outfit = outfits[0] ?? null;

  // 3. Overall similarity: matched items count fully, missing ones count as 0
  const overall = matches.length ? matches.reduce((s, m) => s + (m.item ? m.similarity : 0), 0) / matches.length : 0;

  // 4. Honest differences
  const differences: string[] = [];
  for (const m of matches) if (m.item && m.similarity < 0.92) differences.push(...describeDifference(m.ref, m.item));
  if (outfit) {
    const extra = outfit.pieces.filter((p) => !mustInclude.includes(p.item.id) && ["top", "bottom", "shoes", "outerwear"].includes(p.role));
    for (const p of extra) differences.push(`Added your ${midSentence(p.item.name)} to complete the outfit (not clearly visible in the reference).`);
  }
  for (const m of matches) if (m.item && !mustInclude.includes(m.item.id)) differences.push(`Your ${midSentence(m.item.name)} matches a piece in the reference, but the outfit can only wear one ${roleForCategory(m.item.category)} at a time, so it was left out.`);
  if (modifier === "more-casual") differences.push("Shifted one step more casual than the reference, as requested.");
  if (modifier === "more-formal") differences.push("Shifted one step dressier than the reference, as requested.");

  if (modifier === "more-minimalist") differences.push("Favoured plain, quiet pieces and a minimalist styling, as requested.");
  const tiers = modifier === "cheaper" ? ["budget"] : undefined;
  const missing = modifier === "only-owned" ? [] : matches.filter((m) => m.quality !== "close").map((m) => {
    const noun = m.ref.subcategory ? subWord(m.ref.subcategory) : CATEGORY_SINGULAR[m.ref.category] ?? m.ref.category;
    const text = `${colorWord(m.ref.color)} ${noun}`;
    return { ref: m.ref, label: capitalise(text), links: retailerLinks(text, { tiers, category: m.ref.category, subcategory: m.ref.subcategory }) };
  });
  if (modifier === "cheaper") differences.push(missing.length ? "Store links for missing pieces are limited to budget-priced stores. Prices aren't checked, so compare on the store's site." : "Nothing needs buying: this look is built entirely from what you own, the cheapest option there is.");

  return {
    matches,
    outfit,
    overallSimilarity: Math.round(overall * 100),
    missing,
    differences: [...new Set(differences)],
    alternatives: outfits.slice(1),
    modifier,
    disclaimer: "This is the closest combination from your wardrobe — not an exact copy of the reference photo. Differences are listed below.",
  };
}

function order(c: string) {
  return ["tops", "bottoms", "shoes", "outerwear", "accessories", "bags", "headwear", "eyewear"].indexOf(c);
}
