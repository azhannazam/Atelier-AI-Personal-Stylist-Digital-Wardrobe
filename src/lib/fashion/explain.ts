/**
 * Deterministic, rule-derived explanation text. Used directly when no LLM is available
 * and as the factual grounding the LLM is asked to rephrase (it may not invent facts).
 */
import { getStyle } from "./styles";
import type { GeneratedOutfit } from "./types";

export function templateExplanation(o: GeneratedOutfit): string {
  const style = o.styles.map((s) => getStyle(s)?.label).filter(Boolean).join(" / ") || "everyday";
  const reasons = o.score.reasons.slice(0, 3);
  const lead = `A ${style.toLowerCase()} look built from ${o.pieces.length} pieces you own.`;
  return [lead, ...reasons].join(" ");
}

export function outfitFacts(o: GeneratedOutfit) {
  return {
    name: o.name,
    styles: o.styles.map((s) => getStyle(s)?.label ?? s),
    pieces: o.pieces.map((p) => ({ role: p.role, name: p.item.name, colour: p.item.primaryColor, fit: p.item.fit ?? undefined })),
    score: Math.round(o.score.total),
    colourScheme: o.score.scheme,
    whyItWorks: o.score.reasons,
    watchOuts: o.score.warnings,
    tips: o.score.tips,
  };
}

const TIP_TOPICS = ["tuck", "roll", "cuff", "collar", "layer", "belt", "sleeve", "accessor", "jacket", "colour", "color", "sock", "hem"];
const STOP = new Set(["the", "a", "an", "and", "or", "to", "of", "on", "in", "for", "so", "it", "your", "you", "with", "this", "that", "is", "can", "keep", "try", "look", "outfit"]);
const words = (s: string) => new Set(s.toLowerCase().match(/[a-z]+/g)?.filter((w) => w.length > 2 && !STOP.has(w)) ?? []);

/** True when two tips give essentially the same advice (same styling move or heavy word overlap). */
export function similarTips(a: string, b: string) {
  const la = a.toLowerCase(), lb = b.toLowerCase();
  if (TIP_TOPICS.some((t) => la.includes(t) && lb.includes(t))) return true;
  const wa = words(a), wb = words(b);
  const inter = [...wa].filter((w) => wb.has(w)).length;
  const union = new Set([...wa, ...wb]).size;
  return union > 0 && inter / union >= 0.45;
}

/** Merge primary tips (kept as-is) with secondary ones, dropping near-duplicates. */
export function mergeTips(primary: string[], secondary: string[], max = 5) {
  const out: string[] = [];
  for (const t of [...primary, ...secondary]) if (!out.some((o) => similarTips(o, t))) out.push(t);
  return out.slice(0, max);
}
