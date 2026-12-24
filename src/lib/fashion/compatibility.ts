/**
 * Component 2 — Fashion Compatibility Engine.
 * Scores a complete outfit (0–100) with an explainable breakdown. Pure and deterministic.
 */
import { analyseHarmony, getColor, type ColorInput } from "./colors";
import { getOccasion, getStyle, type StyleProfile } from "./styles";
import { getSubcategory, SUBTLE_PATTERNS, type OutfitRole } from "./taxonomy";
import type { EngineItem, OutfitPiece, OutfitScore, ScoreBreakdown, StyleContext } from "./types";
import { isRainy, isSunny, tempBand, WARMTH_TARGET } from "./weather";

export const WEIGHTS: Record<Exclude<keyof ScoreBreakdown, "novelty">, number> = {
  color: 0.22,
  style: 0.18,
  formality: 0.15,
  weather: 0.13,
  pattern: 0.07,
  proportion: 0.09,
  occasion: 0.06,
  personal: 0.06,
  finishing: 0.04,
};

const CORE_ROLES: OutfitRole[] = ["top", "bottom", "outerwear", "shoes"];
const ROLE_VISUAL_WEIGHT: Record<OutfitRole, number> = {
  top: 1, bottom: 1, outerwear: 1, shoes: 0.6, bag: 0.35, headwear: 0.35, eyewear: 0.15, accessory: 0.2,
};
const ROLE_STYLE_WEIGHT: Record<OutfitRole, number> = {
  top: 1, bottom: 1, outerwear: 0.9, shoes: 0.8, bag: 0.35, headwear: 0.4, eyewear: 0.25, accessory: 0.3,
};

const BELTABLE = new Set(["trousers", "chinos", "jeans", "linen-trousers", "tailored-shorts"]);
const LEATHER_SHOES = new Set(["loafers", "dress-shoes", "boots", "chelsea-boots"]);
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));

export function signatureOf(ids: string[]): string {
  return [...ids].sort().join("+");
}

/** How well a single item fits a style profile (0…1). */
export function styleAffinity(item: EngineItem, style: StyleProfile): number {
  let s = 0.35;
  if (item.styles.includes(style.key)) s += 0.45;
  if (style.keyPieces.includes(item.subcategory)) s += 0.3;
  if (style.avoidPieces.includes(item.subcategory)) s -= 0.45;
  if (style.palette.includes(item.primaryColor)) s += 0.12;
  if (style.avoidPatterns.includes(item.pattern)) s -= 0.3;
  else if (style.patterns.includes(item.pattern)) s += 0.05;
  if (item.fit && style.fits.includes(item.fit)) s += 0.06;
  if (item.material && style.materials.includes(item.material)) s += 0.05;
  const [lo, hi] = style.formality;
  if (item.category !== "accessories" && item.category !== "eyewear") {
    if (item.formality < lo) s -= 0.12 * (lo - item.formality);
    else if (item.formality > hi) s -= 0.12 * (item.formality - hi);
  }
  return clamp(s);
}

/** Target formality from explicit value → occasion → requested styles → null. */
export function targetFormalityFor(ctx: StyleContext): number | null {
  if (ctx.targetFormality) return ctx.targetFormality;
  const occ = getOccasion(ctx.occasion);
  if (occ) return (occ.formality[0] + occ.formality[1]) / 2;
  const styles = (ctx.styles ?? []).map(getStyle).filter(Boolean) as StyleProfile[];
  if (styles.length) return styles.reduce((s, st) => s + (st.formality[0] + st.formality[1]) / 2, 0) / styles.length;
  return null;
}

function weatherScore(pieces: OutfitPiece[], ctx: StyleContext, reasons: string[], warnings: string[]): number {
  const w = ctx.weather;
  if (!w) return 0.75;
  const temp = w.apparentC ?? w.temperatureC;
  const band = tempBand(temp);
  const top = pieces.find((p) => p.role === "top")?.item;
  const bottom = pieces.find((p) => p.role === "bottom")?.item;
  const outer = pieces.find((p) => p.role === "outerwear")?.item;
  const shoes = pieces.find((p) => p.role === "shoes")?.item;
  const insulation = (top?.warmth ?? 1) + (outer?.warmth ?? 0) + 0.5 * (bottom?.warmth ?? (getSubcategory(top?.subcategory ?? "")?.onePiece ? 0 : 1));
  const [lo, hi] = WARMTH_TARGET[band];
  let s = 1;
  if (insulation < lo) s -= (lo - insulation) * 0.22;
  if (insulation > hi) s -= (insulation - hi) * 0.22;
  const t = Math.round(temp);

  if (band === "hot" || band === "warm") {
    if (outer && outer.warmth >= 3) { s -= 0.25; warnings.push(`A ${outer.name.toLowerCase()} will be too warm at ${t}°C.`); }
    if (top && (top.warmth >= 4 || (band === "hot" && top.warmth >= 3))) { s -= 0.35; warnings.push(`The ${top.name.toLowerCase()} is too warm for ${t}°C.`); }
    if (s >= 0.8) reasons.push(`Light, breathable layers suit ${t}°C.`);
    const breathable = pieces.some((p) => p.item.material === "linen") ;
    if (breathable) { s += 0.05; reasons.push("Linen keeps you cool in the heat."); }
  } else if (band === "cool" || band === "cold") {
    if (!outer && (top?.warmth ?? 0) < 4) { s -= 0.3; warnings.push(`At ${t}°C you'll want a jacket or a warmer layer.`); }
    if (bottom?.subcategory === "shorts" || bottom?.subcategory === "tailored-shorts") { s -= 0.35; warnings.push(`Shorts are too cold for ${t}°C.`); }
    if (shoes?.subcategory === "sandals") { s -= 0.3; warnings.push("Sandals aren't suitable for this temperature."); }
    if (s >= 0.8) reasons.push(`Layered warmly enough for ${t}°C.`);
  } else if (s >= 0.8) {
    reasons.push(`Comfortable layering for a mild ${t}°C.`);
  }

  if (isRainy(w.weatherCode, w.precipitationProbability)) {
    if (pieces.some((p) => p.item.material === "suede")) { s -= 0.2; warnings.push("Suede and rain don't mix — consider another pair."); }
    if (shoes?.material === "canvas") s -= 0.08;
    if (outer && ["windbreaker", "trench-coat", "coat"].includes(outer.subcategory)) { s += 0.08; reasons.push(`The ${outer.name.toLowerCase()} gives protection against the rain.`); }
  }
  return clamp(s);
}

function patternScore(pieces: OutfitPiece[], reasons: string[], warnings: string[]): number {
  const garments = pieces.filter((p) => CORE_ROLES.includes(p.role) || p.role === "headwear");
  const patterned = garments.filter((p) => !SUBTLE_PATTERNS.has(p.item.pattern));
  if (patterned.length === 0) { reasons.push("Solid pieces keep the look clean and easy to style."); return 0.88; }
  if (patterned.length === 1) { reasons.push(`The ${patterned[0].item.pattern} ${patterned[0].item.name.toLowerCase()} is the single focal point; everything else stays quiet.`); return 1; }
  if (patterned.length === 2) {
    const [a, b] = patterned.map((p) => p.item.pattern);
    const linear = new Set(["striped", "checked", "plaid", "houndstooth", "pinstripe"]);
    if (a === b) { warnings.push(`Two ${a} pieces can blur together — vary the scale or swap one for a solid.`); return 0.45; }
    if (linear.has(a) && linear.has(b)) { warnings.push("Mixing two geometric patterns is advanced styling — keep colours tightly related."); return 0.5; }
    warnings.push("Two patterns compete; make one of them a solid if it feels busy.");
    return 0.55;
  }
  warnings.push("Three or more patterns make the outfit look busy.");
  return 0.2;
}

function proportionScore(pieces: OutfitPiece[], ctx: StyleContext, reasons: string[], warnings: string[]): number {
  const top = pieces.find((p) => p.role === "top")?.item;
  const bottom = pieces.find((p) => p.role === "bottom")?.item;
  const shoes = pieces.find((p) => p.role === "shoes")?.item;
  const outer = pieces.find((p) => p.role === "outerwear")?.item;
  let s = 0.82;
  const volumeStyles = (ctx.styles ?? []).some((k) => ["streetwear", "korean", "japanese-minimalist", "gorpcore"].includes(k));
  const loose = (f?: string | null) => f === "oversized" || f === "relaxed" || f === "wide";
  const fitted = (f?: string | null) => f === "slim" || f === "tailored" || f === "regular";

  if (top && bottom) {
    if (loose(top.fit) && fitted(bottom.fit)) { s = 0.98; reasons.push(`The ${top.fit} ${top.subcategory.replace("-", " ")} balances the ${bottom.fit ?? "neater"} ${bottom.subcategory.replace("-", " ")} — loose on top, structured below.`); }
    else if (fitted(top.fit) && loose(bottom.fit)) { s = 0.92; reasons.push("A neater top with a relaxed trouser creates a modern, balanced silhouette."); }
    else if (loose(top.fit) && loose(bottom.fit)) {
      s = volumeStyles ? 0.92 : 0.66;
      if (volumeStyles) reasons.push("Relaxed volume top and bottom gives an intentional, contemporary shape.");
      else warnings.push("Loose on top and bottom can swamp your frame; try a slimmer trouser or tuck the top.");
    } else if (top.fit === "tailored" && bottom.fit === "tailored") { s = 0.95; reasons.push("Tailored pieces top and bottom create a sharp, clean line."); }
  }

  // Pairing rules stylists apply
  const sub = (i?: EngineItem) => i?.subcategory ?? "";
  if (bottom && shoes) {
    if (["shorts", "tailored-shorts"].includes(sub(bottom)) && ["dress-shoes", "chelsea-boots", "boots"].includes(sub(shoes))) { s -= 0.35; warnings.push("Heavy formal shoes look awkward with shorts."); }
    if (["trousers"].includes(sub(bottom)) && ["running-shoes", "hiking-boots"].includes(sub(shoes))) { s -= 0.3; warnings.push("Athletic shoes undercut tailored trousers — clean sneakers or loafers work better."); }
    if (["joggers", "cargo-pants"].includes(sub(bottom)) && ["loafers", "dress-shoes", "heels"].includes(sub(shoes))) { s -= 0.3; warnings.push("Formal shoes clash with joggers/cargos."); }
    if (["chinos", "trousers", "linen-trousers"].includes(sub(bottom)) && sub(shoes) === "loafers") { s += 0.05; reasons.push("Loafers with trousers is a classic, polished pairing."); }
    if (["jeans", "chinos"].includes(sub(bottom)) && sub(shoes) === "sneakers" && shoes.primaryColor === "white") { s += 0.04; reasons.push("White sneakers keep the look fresh and versatile."); }
  }
  if (top && outer) {
    if (sub(top) === "hoodie" && ["blazer", "suit-jacket", "coat"].includes(sub(outer))) { s -= 0.12; warnings.push("A hoodie under tailoring is a bold streetwear move — make sure it's intentional."); }
    if (["sweater", "hoodie"].includes(sub(top)) && sub(outer) === "cardigan") s -= 0.15;
  }
  if (top && ["suit-jacket"].includes(sub(outer)) && ["graphic-tee", "tank-top"].includes(sub(top))) s -= 0.2;
  const sporty = ["hoodie", "sweatshirt", "graphic-tee", "tank-top"];
  if (top && bottom && sporty.includes(sub(top)) && ["trousers"].includes(sub(bottom))) { s -= 0.22; warnings.push(`A ${sub(top).replace("-", " ")} with tailored trousers mixes gym and office codes.`); }
  if (top && shoes && sporty.includes(sub(top)) && ["loafers", "dress-shoes", "heels"].includes(sub(shoes))) { s -= 0.18; warnings.push(`${shoes.name} feel too formal for a ${sub(top).replace("-", " ")}.`); }
  if (top && bottom && ["sweater", "hoodie", "sweatshirt"].includes(sub(top)) && ["shorts", "tailored-shorts"].includes(sub(bottom))) { s -= 0.2; warnings.push("A warm knit with shorts sends mixed weather signals."); }
  return clamp(s);
}

function finishingScore(pieces: OutfitPiece[], reasons: string[], tips: string[]): number {
  const bottom = pieces.find((p) => p.role === "bottom")?.item;
  const shoes = pieces.find((p) => p.role === "shoes")?.item;
  const extras = pieces.filter((p) => !CORE_ROLES.includes(p.role));
  const belt = pieces.find((p) => p.item.subcategory === "belt")?.item;
  let s = 0.55 + Math.min(extras.length, 3) * 0.13;
  if (!shoes) s -= 0.3;
  if (extras.length > 4) s -= 0.15 * (extras.length - 4);
  if (belt && bottom && !BELTABLE.has(bottom.subcategory)) s -= 0.2;
  if (belt && shoes && LEATHER_SHOES.has(shoes.subcategory)) {
    const bf = getColor(belt.primaryColor)?.family, sf = getColor(shoes.primaryColor)?.family;
    if (bf && bf === sf) { s += 0.1; reasons.push("The belt matches the shoes — a small detail that ties everything together."); }
    else { s -= 0.08; tips.push("Try to match your belt colour to your leather shoes."); }
  }
  // Add-ons must match the outfit's formality (a cap with tailoring, a tie with shorts…)
  const core = pieces.filter((p) => CORE_ROLES.includes(p.role));
  const coreAvg = core.length ? core.reduce((a, p) => a + p.item.formality, 0) / core.length : 2.5;
  for (const p of extras) {
    if (p.role === "eyewear") continue;
    const gap = Math.abs(p.item.formality - coreAvg);
    if (gap >= 2) s -= 0.18 * (gap - 1);
  }
  // Metal tones: silver + gold mixed accessories
  const metals = new Set(pieces.filter((p) => p.role === "accessory").map((p) => p.item.primaryColor).filter((c) => c === "silver" || c === "gold"));
  if (metals.size > 1) { s -= 0.08; tips.push("Keep metal tones consistent — all silver or all gold."); }
  // Duplicated roles (two belts, two hats…)
  const seen = new Set<string>();
  for (const p of extras) {
    const key = p.role === "accessory" ? p.item.subcategory : p.role;
    if (seen.has(key)) s -= 0.3;
    seen.add(key);
  }
  return clamp(s);
}

export function scoreOutfit(pieces: OutfitPiece[], ctx: StyleContext = {}): OutfitScore {
  const reasons: string[] = [];
  const warnings: string[] = [];
  const tips: string[] = [];
  const core = pieces.filter((p) => CORE_ROLES.includes(p.role));

  // --- Colour ---
  const colorInputs: ColorInput[] = [];
  for (const p of pieces) {
    colorInputs.push({ name: p.item.primaryColor, hex: p.item.primaryHex, weight: ROLE_VISUAL_WEIGHT[p.role] });
  }
  const harmony = analyseHarmony(colorInputs);
  reasons.push(...harmony.reasons);
  warnings.push(...harmony.warnings);
  let color = harmony.score;

  // --- Style ---
  const targetStyles = (ctx.styles?.length ? ctx.styles : []).map(getStyle).filter(Boolean) as StyleProfile[];
  let style: number;
  if (targetStyles.length) {
    let num = 0, den = 0;
    const mismatched: string[] = [];
    for (const p of pieces) {
      const aff = Math.max(...targetStyles.map((st) => styleAffinity(p.item, st)));
      const w = ROLE_STYLE_WEIGHT[p.role];
      num += aff * w; den += w;
      if (aff < 0.35 && CORE_ROLES.includes(p.role)) mismatched.push(p.item.name);
    }
    style = den ? num / den : 0.5;
    const label = targetStyles.map((s) => s.label).join(" / ");
    if (style >= 0.7) reasons.push(`Every key piece reads ${label}.`);
    if (mismatched.length) warnings.push(`${mismatched.join(", ")} ${mismatched.length > 1 ? "don't" : "doesn't"} quite fit a ${label} look.`);
  } else {
    // No requested style: reward pieces that share aesthetic tags (coherence)
    const tagged = core.filter((p) => p.item.styles.length);
    if (tagged.length >= 2) {
      let overlap = 0, pairs = 0;
      for (let i = 0; i < tagged.length; i++) for (let j = i + 1; j < tagged.length; j++) {
        pairs++;
        if (tagged[i].item.styles.some((s) => tagged[j].item.styles.includes(s))) overlap++;
      }
      style = 0.55 + 0.4 * (overlap / pairs);
    } else style = 0.7;
    const profile = (ctx.profileStyles ?? []).map(getStyle).filter(Boolean) as StyleProfile[];
    if (profile.length) {
      const aff = core.reduce((s, p) => s + Math.max(...profile.map((st) => styleAffinity(p.item, st))), 0) / Math.max(core.length, 1);
      style = 0.6 * style + 0.4 * aff;
    }
  }

  // --- Formality ---
  const target = targetFormalityFor(ctx);
  const coreF = core.map((p) => p.item.formality);
  const spread = coreF.length ? Math.max(...coreF) - Math.min(...coreF) : 0;
  let formality = 1 - 0.24 * Math.max(0, spread - 1);
  if (target !== null && coreF.length) {
    const avgDist = coreF.reduce((s, f) => s + Math.max(0, Math.abs(f - target) - 0.5), 0) / coreF.length;
    formality -= 0.22 * avgDist;
  }
  formality = clamp(formality);
  if (spread >= 3) warnings.push("The pieces sit at very different formality levels — some look dressy, some very casual.");
  else if (formality >= 0.85 && coreF.length >= 2) reasons.push("All pieces share a consistent level of formality.");

  // --- Weather ---
  const weather = weatherScore(pieces, ctx, reasons, warnings);

  // --- Pattern ---
  const pattern = patternScore(pieces, reasons, warnings);

  // --- Proportion & pairing ---
  const proportion = proportionScore(pieces, ctx, reasons, warnings);

  // --- Occasion ---
  let occasion = 0.8;
  const occ = getOccasion(ctx.occasion);
  if (occ) {
    const bad = pieces.filter((p) => occ.avoid.includes(p.item.subcategory));
    if (bad.length) {
      occasion = 0.1;
      warnings.push(`${bad.map((b) => b.item.name).join(", ")} ${bad.length > 1 ? "aren't" : "isn't"} appropriate for ${occ.label.toLowerCase()}.`);
    } else {
      occasion = 1;
      reasons.push(`Appropriate for ${occ.label.toLowerCase()}.`);
    }
  }

  // --- Personal ---
  let personal = 0.65;
  const garmentColors = pieces.filter((p) => ROLE_VISUAL_WEIGHT[p.role] >= 0.6).map((p) => p.item.primaryColor);
  const fav = new Set(ctx.favoriteColors ?? []);
  const dis = new Set(ctx.dislikedColors ?? []);
  const favHits = garmentColors.filter((c) => fav.has(c));
  const disHits = pieces.filter((p) => dis.has(p.item.primaryColor));
  if (favHits.length) { personal += 0.12; reasons.push(`Uses your favourite colour${favHits.length > 1 ? "s" : ""}: ${[...new Set(favHits)].map((c) => getColor(c)?.label.toLowerCase() ?? c).join(", ")}.`); }
  if (disHits.length) { personal -= 0.45; warnings.push(`Includes a colour you said you dislike (${disHits[0].item.primaryColor}).`); }
  if (ctx.colorPreference?.length) {
    const want = new Set(ctx.colorPreference);
    const hit = pieces.some((p) => want.has(p.item.primaryColor));
    color = clamp(color + (hit ? 0.08 : -0.12));
  }
  if (ctx.preferredFit) {
    const fitHits = core.filter((p) => p.item.fit === ctx.preferredFit).length;
    personal += Math.min(0.1, fitHits * 0.05);
  }
  const comfort = ctx.comfortPriority ?? 3;
  if (comfort >= 4) {
    const stiff = core.filter((p) => p.item.formality >= 4 || p.item.fit === "tailored" || p.item.fit === "slim").length;
    const easy = core.filter((p) => p.item.fit === "relaxed" || p.item.fit === "oversized" || p.item.subcategory === "sneakers").length;
    personal += (comfort - 3) * 0.05 * (easy - stiff);
  }
  if (ctx.preferences) {
    const prefs = ctx.preferences;
    let learned = 0;
    for (const p of pieces) learned += prefs[`item:${p.item.id}`] ?? 0;
    for (let i = 0; i < core.length; i++) for (let j = i + 1; j < core.length; j++) {
      learned += prefs[`pair:${[core[i].item.id, core[j].item.id].sort().join("|")}`] ?? 0;
    }
    for (const c of garmentColors) learned += 0.3 * (prefs[`color:${c}`] ?? 0);
    for (const st of ctx.styles ?? []) learned += 0.5 * (prefs[`style:${st}`] ?? 0);
    personal += 0.25 * Math.tanh(learned / 2);
    if (learned > 1) reasons.push("Similar to outfits you've liked before.");
  }
  personal = clamp(personal);

  // --- Finishing ---
  const finishing = finishingScore(pieces, reasons, tips);

  // --- Novelty penalty ---
  let novelty = 0;
  const sig = signatureOf(pieces.map((p) => p.item.id));
  if (ctx.recentSignatures?.includes(sig)) { novelty += 0.18; warnings.push("You've worn this exact combination recently."); }
  if (ctx.recentItemDays) {
    for (const p of core) {
      const d = ctx.recentItemDays[p.item.id];
      if (d !== undefined && d < 3 && p.role !== "shoes") novelty += 0.05 * (3 - d);
    }
  }
  novelty = Math.min(0.3, novelty);

  const breakdown: ScoreBreakdown = { color, style, formality, weather, pattern, proportion, occasion, personal, finishing, novelty };
  let total = 0;
  for (const [k, w] of Object.entries(WEIGHTS)) total += w * breakdown[k as keyof typeof WEIGHTS];
  // Weakest link: one serious flaw (clashing colours, wrong formality, wrong weather) ruins an outfit
  // even when everything else is fine, so shortfalls below 0.7 are penalised beyond their weight.
  let shortfall = 0;
  for (const k of ["color", "style", "formality", "weather", "proportion", "occasion", "pattern"] as const) {
    shortfall += Math.max(0, 0.7 - breakdown[k]);
  }
  total = clamp(total - novelty - 0.6 * shortfall) * 100;

  // Hard requirement: a wearable outfit needs a top and a bottom (or a one-piece)
  const hasTop = pieces.some((p) => p.role === "top");
  const onePiece = pieces.some((p) => p.role === "top" && getSubcategory(p.item.subcategory)?.onePiece);
  const hasBottom = pieces.some((p) => p.role === "bottom");
  if (!hasTop || (!hasBottom && !onePiece)) total *= 0.4;

  tips.push(...contextTips(pieces, ctx, targetStyles));
  const palette = [...new Set(pieces.filter((p) => ROLE_VISUAL_WEIGHT[p.role] >= 0.35).map((p) => p.item.primaryHex.toUpperCase()))];

  return {
    total: Math.round(total * 10) / 10,
    breakdown,
    reasons: dedupe(reasons),
    warnings: dedupe(warnings),
    tips: dedupe(tips).slice(0, 5),
    palette,
    scheme: harmony.scheme,
  };
}

function contextTips(pieces: OutfitPiece[], ctx: StyleContext, styles: StyleProfile[]): string[] {
  const tips: string[] = [];
  const sub = (role: OutfitRole) => pieces.find((p) => p.role === role)?.item;
  const top = sub("top"), bottom = sub("bottom"), shoes = sub("shoes");
  if (top && bottom && ["shirt", "oxford-shirt", "dress-shirt", "linen-shirt", "polo", "knit-polo"].includes(top.subcategory) && ["trousers", "chinos", "linen-trousers"].includes(bottom.subcategory)) {
    tips.push("Tuck the shirt in for a cleaner, more polished waistline.");
  }
  if (top && top.fit === "oversized" && bottom && ["jeans", "trousers", "chinos"].includes(bottom.subcategory)) {
    tips.push("Try a loose front-tuck so the oversized top doesn't shorten your legs.");
  }
  if (bottom?.subcategory === "jeans" && shoes?.subcategory === "sneakers") tips.push("A small cuff or a cropped hem shows off the sneakers.");
  if (ctx.weather && tempBand(ctx.weather.apparentC ?? ctx.weather.temperatureC) === "hot" && top && ["shirt", "oxford-shirt", "linen-shirt"].includes(top.subcategory)) {
    tips.push("Roll the sleeves twice to stay cool and look relaxed.");
  }
  if (ctx.weather && isRainy(ctx.weather.weatherCode, ctx.weather.precipitationProbability)) tips.push("Rain is likely — bring an umbrella.");
  if (ctx.weather && isSunny(ctx.weather.weatherCode, ctx.weather.isDay) && !pieces.some((p) => p.item.subcategory === "sunglasses")) {
    tips.push("It's sunny — sunglasses would finish the look.");
  }
  for (const st of styles.slice(0, 2)) {
    const rule = st.rules.find((r) => !(/tuck/i.test(r) && tips.some((t) => /tuck/i.test(t))));
    if (rule) tips.push(rule);
  }
  return tips;
}

function dedupe(list: string[]) {
  return [...new Set(list)];
}
