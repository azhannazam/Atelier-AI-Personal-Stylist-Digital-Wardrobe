/**
 * Colour science for fashion: named palette, sRGB → CIELAB, CIEDE2000 distance,
 * nearest-name mapping and outfit-level colour harmony analysis.
 */

export interface NamedColor {
  name: string;
  label: string;
  hex: string;
  /** neutrals combine with almost anything */
  neutral: boolean;
  /** coarse family used for balance analysis */
  family: "white" | "black" | "grey" | "brown" | "blue" | "green" | "red" | "pink" | "purple" | "yellow" | "orange";
}

export const NAMED_COLORS: NamedColor[] = [
  { name: "white", label: "White", hex: "#F7F7F5", neutral: true, family: "white" },
  { name: "cream", label: "Cream / off-white", hex: "#EFE8D8", neutral: true, family: "white" },
  { name: "beige", label: "Beige", hex: "#D8C7A8", neutral: true, family: "brown" },
  { name: "camel", label: "Camel", hex: "#B98B57", neutral: true, family: "brown" },
  { name: "khaki", label: "Khaki", hex: "#B5A57A", neutral: true, family: "brown" },
  { name: "tan", label: "Tan", hex: "#A87B50", neutral: true, family: "brown" },
  { name: "brown", label: "Brown", hex: "#6B4A33", neutral: true, family: "brown" },
  { name: "chocolate", label: "Dark brown", hex: "#3F2A1F", neutral: true, family: "brown" },
  { name: "light-grey", label: "Light grey", hex: "#C9C9C6", neutral: true, family: "grey" },
  { name: "grey", label: "Grey", hex: "#8E8E8B", neutral: true, family: "grey" },
  { name: "charcoal", label: "Charcoal", hex: "#3E3F42", neutral: true, family: "grey" },
  { name: "black", label: "Black", hex: "#151515", neutral: true, family: "black" },
  { name: "navy", label: "Navy", hex: "#1F2A44", neutral: true, family: "blue" },
  { name: "denim", label: "Denim blue", hex: "#4A6383", neutral: true, family: "blue" },
  { name: "light-blue", label: "Light blue", hex: "#A9C4DE", neutral: false, family: "blue" },
  { name: "blue", label: "Blue", hex: "#2F5DA8", neutral: false, family: "blue" },
  { name: "teal", label: "Teal", hex: "#2D6E6E", neutral: false, family: "green" },
  { name: "olive", label: "Olive", hex: "#5E6238", neutral: true, family: "green" },
  { name: "sage", label: "Sage", hex: "#A3AF91", neutral: false, family: "green" },
  { name: "green", label: "Green", hex: "#2F7A45", neutral: false, family: "green" },
  { name: "forest", label: "Forest green", hex: "#24402E", neutral: false, family: "green" },
  { name: "burgundy", label: "Burgundy", hex: "#6A1F2B", neutral: false, family: "red" },
  { name: "red", label: "Red", hex: "#B8262E", neutral: false, family: "red" },
  { name: "rust", label: "Rust", hex: "#A04E2A", neutral: false, family: "orange" },
  { name: "orange", label: "Orange", hex: "#E07A2E", neutral: false, family: "orange" },
  { name: "mustard", label: "Mustard", hex: "#C9A23A", neutral: false, family: "yellow" },
  { name: "yellow", label: "Yellow", hex: "#EED55B", neutral: false, family: "yellow" },
  { name: "pink", label: "Pink", hex: "#E7A9B8", neutral: false, family: "pink" },
  { name: "lavender", label: "Lavender", hex: "#B7A8D6", neutral: false, family: "purple" },
  { name: "purple", label: "Purple", hex: "#5B3A7A", neutral: false, family: "purple" },
  { name: "silver", label: "Silver", hex: "#BFC1C4", neutral: true, family: "grey" },
  { name: "gold", label: "Gold", hex: "#C8A44D", neutral: true, family: "yellow" },
];

export const COLOR_MAP = new Map(NAMED_COLORS.map((c) => [c.name, c]));

export function getColor(name: string | null | undefined): NamedColor | undefined {
  if (!name) return undefined;
  return COLOR_MAP.get(name.toLowerCase().trim().replace(/\s+/g, "-"));
}

// ---------------------------------------------------------------------------
// Conversions
// ---------------------------------------------------------------------------

export type RGB = [number, number, number];
export type Lab = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace("#", "").trim();
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) throw new Error(`Invalid hex colour: ${hex}`);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  return "#" + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function isValidHex(hex: string): boolean {
  return /^#?[0-9a-fA-F]{6}$/.test(hex.trim());
}

function srgbToLinear(c: number) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function rgbToLab([r, g, b]: RGB): Lab {
  const R = srgbToLinear(r), G = srgbToLinear(g), B = srgbToLinear(b);
  // D65
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = (R * 0.2126 + G * 0.7152 + B * 0.0722) / 1.0;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function hexToLab(hex: string): Lab {
  return rgbToLab(hexToRgb(hex));
}

export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

/** CIEDE2000 colour difference. ~2.3 is a just-noticeable difference. */
export function deltaE2000(lab1: Lab, lab2: Lab): number {
  const [L1, a1, b1] = lab1;
  const [L2, a2, b2] = lab2;
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2);
  const Cbar = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Math.pow(Cbar, 7) / (Math.pow(Cbar, 7) + Math.pow(25, 7))));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const hp = (a: number, b: number) => {
    if (a === 0 && b === 0) return 0;
    const h = Math.atan2(b, a) / rad;
    return h >= 0 ? h : h + 360;
  };
  const h1p = hp(a1p, b1), h2p = hp(a2p, b2);
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  const Lbp = (L1 + L2) / 2;
  const Cbp = (C1p + C2p) / 2;
  let hbp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) > 180) hbp = h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2;
    else hbp = (h1p + h2p) / 2;
  }
  const T = 1 - 0.17 * Math.cos((hbp - 30) * rad) + 0.24 * Math.cos(2 * hbp * rad) +
    0.32 * Math.cos((3 * hbp + 6) * rad) - 0.2 * Math.cos((4 * hbp - 63) * rad);
  const dTheta = 30 * Math.exp(-Math.pow((hbp - 275) / 25, 2));
  const Rc = 2 * Math.sqrt(Math.pow(Cbp, 7) / (Math.pow(Cbp, 7) + Math.pow(25, 7)));
  const Sl = 1 + (0.015 * Math.pow(Lbp - 50, 2)) / Math.sqrt(20 + Math.pow(Lbp - 50, 2));
  const Sc = 1 + 0.045 * Cbp;
  const Sh = 1 + 0.015 * Cbp * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;
  return Math.sqrt(
    Math.pow(dLp / Sl, 2) + Math.pow(dCp / Sc, 2) + Math.pow(dHp / Sh, 2) + Rt * (dCp / Sc) * (dHp / Sh),
  );
}

export function colorDistance(hexA: string, hexB: string): number {
  return deltaE2000(hexToLab(hexA), hexToLab(hexB));
}

const NAMED_LABS = NAMED_COLORS.filter((c) => c.name !== "silver" && c.name !== "gold").map((c) => ({ c, lab: hexToLab(c.hex) }));

/** Map an arbitrary measured colour to the closest named fashion colour. */
export function nearestNamedColor(hex: string): NamedColor {
  const lab = hexToLab(hex);
  let best = NAMED_LABS[0];
  let bestD = Infinity;
  for (const entry of NAMED_LABS) {
    const d = deltaE2000(lab, entry.lab);
    if (d < bestD) { bestD = d; best = entry; }
  }
  return best.c;
}

/** Hex for a colour reference that may be a name or a hex string. */
export function resolveHex(nameOrHex: string): string {
  if (isValidHex(nameOrHex)) return nameOrHex.startsWith("#") ? nameOrHex.toUpperCase() : "#" + nameOrHex.toUpperCase();
  return getColor(nameOrHex)?.hex ?? "#8E8E8B";
}

/** Similarity 0…1 between two colours (1 = identical). */
export function colorSimilarity(hexA: string, hexB: string): number {
  const d = colorDistance(hexA, hexB);
  // ΔE 0 → 1.0, ΔE 10 → ~0.6, ΔE 30 → ~0.1
  return Math.max(0, Math.exp(-d / 20));
}

// ---------------------------------------------------------------------------
// Harmony
// ---------------------------------------------------------------------------

export interface ColorInput {
  name: string; // named colour
  hex: string;
  /** visual weight: garments > shoes > accessories */
  weight: number;
}

export interface HarmonyResult {
  score: number; // 0…1
  scheme: "monochrome" | "tonal" | "neutral" | "neutral-plus-accent" | "analogous" | "complementary" | "high-contrast" | "busy" | "clashing";
  reasons: string[];
  warnings: string[];
  accents: string[];
}

function hueOf(hex: string) {
  return rgbToHsl(hexToRgb(hex))[0];
}

function hueDistance(a: number, b: number) {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function isNeutralColor(name: string, hex: string): boolean {
  const named = getColor(name);
  if (named) return named.neutral;
  const [, s] = rgbToHsl(hexToRgb(hex));
  return s < 0.18;
}

export function analyseHarmony(colors: ColorInput[]): HarmonyResult {
  const reasons: string[] = [];
  const warnings: string[] = [];
  if (colors.length === 0) return { score: 0.5, scheme: "neutral", reasons, warnings, accents: [] };

  const garmentColors = colors.filter((c) => c.weight >= 0.5);
  const neutrals = colors.filter((c) => isNeutralColor(c.name, c.hex));
  const accentsRaw = colors.filter((c) => !isNeutralColor(c.name, c.hex));
  const accentNames = [...new Set(accentsRaw.map((c) => c.name))];
  const label = (n: string) => getColor(n)?.label.toLowerCase() ?? n;

  // Lightness contrast between the heaviest garments (top vs bottom)
  const labs = garmentColors.map((c) => hexToLab(c.hex)[0]);
  const lightRange = labs.length >= 2 ? Math.max(...labs) - Math.min(...labs) : 0;

  let score: number;
  let scheme: HarmonyResult["scheme"];

  const families = new Set(garmentColors.map((c) => getColor(c.name)?.family ?? c.name));

  if (accentNames.length === 0) {
    // All neutrals
    if (families.size === 1) {
      scheme = lightRange > 25 ? "tonal" : "monochrome";
      score = 0.88;
      reasons.push(scheme === "tonal"
        ? "A tonal palette — different shades of the same colour family look intentional and refined."
        : "A monochrome palette creates a clean, elongated line.");
    } else {
      scheme = "neutral";
      score = 0.9;
      reasons.push(`An all-neutral palette (${[...new Set(neutrals.filter((c) => c.weight >= 0.5).map((c) => label(c.name).split(" /")[0]))].join(", ")}) is timeless and easy to wear.`);
    }
    if (lightRange < 8 && garmentColors.length >= 2 && families.size > 1) {
      score -= 0.08;
      warnings.push("Top and bottom are very similar in lightness without being the same colour — a little more contrast would look sharper.");
    }
  } else if (accentNames.length === 1) {
    scheme = "neutral-plus-accent";
    const accentWeight = accentsRaw.reduce((s, c) => s + c.weight, 0);
    score = 0.92;
    reasons.push(`Neutrals let the ${label(accentNames[0])} stand out as a single accent colour.`);
    if (accentWeight > 2.2) {
      score -= 0.06;
      warnings.push(`A lot of ${label(accentNames[0])} — consider making it one hero piece.`);
    }
  } else {
    const hues = accentNames.map((n) => hueOf(getColor(n)?.hex ?? accentsRaw.find((a) => a.name === n)!.hex));
    let maxD = 0;
    for (let i = 0; i < hues.length; i++) for (let j = i + 1; j < hues.length; j++) maxD = Math.max(maxD, hueDistance(hues[i], hues[j]));
    if (accentNames.length === 2 && maxD <= 45) {
      scheme = "analogous";
      score = 0.82;
      reasons.push(`${label(accentNames[0])} and ${label(accentNames[1])} sit next to each other on the colour wheel (analogous), so they blend naturally.`);
    } else if (accentNames.length === 2 && maxD >= 150) {
      scheme = "complementary";
      score = 0.72;
      reasons.push(`${label(accentNames[0])} and ${label(accentNames[1])} are complementary — bold, high-energy contrast.`);
      warnings.push("Complementary colours are loud; keep everything else neutral.");
    } else if (accentNames.length === 2) {
      scheme = "high-contrast";
      score = 0.58;
      warnings.push(`${label(accentNames[0])} and ${label(accentNames[1])} compete for attention.`);
    } else if (accentNames.length === 3 && maxD <= 60) {
      scheme = "analogous";
      score = 0.66;
      reasons.push("Three related colours form an analogous palette.");
    } else {
      scheme = accentNames.length >= 4 ? "clashing" : "busy";
      score = accentNames.length >= 4 ? 0.25 : 0.42;
      warnings.push(`Too many accent colours (${accentNames.map(label).join(", ")}) — the outfit may look busy.`);
    }
  }

  // Classic pairings that stylists rely on
  const names = new Set(colors.map((c) => c.name));
  if (names.has("navy") && (names.has("white") || names.has("cream"))) { score += 0.03; reasons.push("Navy with white/cream is a classic, clean pairing."); }
  if ((names.has("beige") || names.has("camel") || names.has("khaki")) && (names.has("white") || names.has("cream"))) { score += 0.03; reasons.push("Beige tones with white/cream read soft and polished."); }
  const clothing = colors.filter((c) => c.weight >= 0.9); // tops, bottoms, outerwear — black shoes with navy are classic
  if (clothing.some((c) => c.name === "black") && clothing.some((c) => c.name === "navy")) { score -= 0.18; warnings.push("Black and navy together can look like a mismatch unless clearly intentional."); }
  if (names.has("brown") && names.has("black")) { score -= 0.02; }

  if (lightRange > 40 && accentNames.length <= 1) reasons.push("Strong light/dark contrast between pieces gives the outfit definition.");

  return { score: Math.max(0, Math.min(1, score)), scheme, reasons, warnings, accents: accentNames };
}
