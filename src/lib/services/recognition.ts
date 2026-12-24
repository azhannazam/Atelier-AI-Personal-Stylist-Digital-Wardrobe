import "server-only";
import sharp from "sharp";
import { colorDistance, getColor, NAMED_COLORS } from "@/lib/fashion/colors";
import { STYLE_KEYS } from "@/lib/fashion/styles";
import { CATEGORY_IDS, FITS, MATERIALS, PATTERNS, SEASONS, resolveGarment } from "@/lib/fashion/taxonomy";
import { extractPalette, type PaletteColor } from "@/lib/images";
import { chat, parseJson, VISION_MODEL } from "./ollama";

/**
 * Component 1 — Clothing Recognition.
 * A local vision-language model (default: Qwen3-VL 4B via Ollama, Apache-2.0) classifies the
 * garment into our taxonomy using a JSON schema with enums, so output is always valid.
 * Colour hex values are MEASURED from the pixels (k-means), not guessed by the model.
 */
export interface Detection {
  name: string;
  categoryId: string;
  subcategory: string;
  primaryColor: string;
  primaryHex: string;
  secondaryColors: string[];
  pattern: string;
  material: string | null;
  fit: string | null;
  styles: string[];
  seasons: string[];
  formality: number;
  warmth: number;
  confidence: number | null;
  source: string; // vision:<model> | pixels
  palette: PaletteColor[];
}

const colorNames = NAMED_COLORS.map((c) => c.name);

// Property order matters: the model describes the item first, then classifies it.
const SCHEMA = {
  type: "object",
  properties: {
    description: { type: "string", description: "One sentence describing the item itself (type, colour, details)" },
    isFashionItem: { type: "boolean", description: "true for any clothing, shoes, bag, hat, eyewear, watch, belt, jewellery or other wearable accessory" },
    category: { type: "string", enum: CATEGORY_IDS },
    garmentType: { type: "string", description: "Specific garment type in plain words, e.g. 'chino trousers', 'oxford shirt', 'chelsea boots'" },
    name: { type: "string", description: "Short item name with colour, e.g. 'Beige chino trousers'" },
    primaryColor: { type: "string", enum: colorNames },
    secondaryColors: { type: "array", items: { type: "string", enum: colorNames }, maxItems: 3 },
    pattern: { type: "string", enum: [...PATTERNS] },
    material: { type: "string", enum: [...MATERIALS, "unknown"] },
    fit: { type: "string", enum: [...FITS, "not-applicable"] },
    styles: { type: "array", items: { type: "string", enum: STYLE_KEYS }, maxItems: 4 },
    seasons: { type: "array", items: { type: "string", enum: [...SEASONS] } },
    formality: { type: "integer", minimum: 1, maximum: 5 },
  },
  required: ["description", "isFashionItem", "category", "garmentType", "name", "primaryColor", "pattern", "material", "fit", "styles", "seasons", "formality"],
};

const PROMPT = `You are a fashion cataloguing assistant. Look at the single clothing item or accessory in the photo.
First describe it in one sentence, then classify it.
Categories: tops (t-shirts, shirts, polos, sweaters, hoodies, dresses, tunics, abayas, baju kurung, baju Melayu), bottoms (trousers, chinos, jeans, shorts, skirts), outerwear (jackets, blazers, coats, overshirts, cardigans), shoes (sneakers, loafers, boots, sandals, flats, heels), accessories (watches, belts, jewellery, scarves, ties), headwear (caps, hats, beanies, hijab/tudung), eyewear (sunglasses, glasses), bags.
Rules:
- Describe only the garment/accessory, never the person wearing it. Do not comment on body shape or appearance.
- primaryColor is the dominant colour of the item itself, ignoring the background.
- formality: 1 lounge/athletic, 2 casual, 3 smart casual, 4 business, 5 formal.
- styles: up to 4 fashion aesthetics this item naturally suits.
- fit: use "not-applicable" for shoes, bags and accessories.
- isFashionItem is true for clothing, shoes, bags, headwear, eyewear and accessories; false only if the photo shows something that is not worn (food, furniture, a landscape…).
Return JSON only.`;

interface VisionOut {
  description: string; isFashionItem: boolean; category: string; garmentType: string; name: string; primaryColor: string; secondaryColors?: string[];
  pattern: string; material: string; fit: string; styles: string[]; seasons: string[]; formality: number;
}

export async function recognizeClothing(image: Buffer): Promise<Detection & { isClothing: boolean }> {
  const palette = await extractPalette(image).catch(() => [] as PaletteColor[]);
  // A smaller JPEG on white keeps the image-token count well inside the context window
  // (large images were truncating the JSON answer) and is faster on an 8 GB GPU.
  const forModel = await sharp(image).resize(768, 768, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 85 }).toBuffer().catch(() => image);
  let modelResponded = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await chat({
      model: VISION_MODEL,
      messages: [{ role: "user", content: PROMPT, images: [forModel.toString("base64")] }],
      format: SCHEMA,
      temperature: attempt === 0 ? 0.1 : 0.3,
      timeoutMs: 90_000,
      numCtx: 8192,
      numPredict: 700,
    });
    if (!res) break; // model unavailable — no point retrying
    modelResponded = true;
    const out = parseJson<VisionOut>(res.content);
    if (out && out.category && out.primaryColor) {
      const det = fromVision(out, palette);
      // Not a fashion item: don't invent a garment name — the user decides what it is.
      if (out.isFashionItem === false) det.name = "Unidentified item";
      return { ...det, isClothing: out.isFashionItem !== false };
    }
  }
  return { ...fromPixels(palette, modelResponded ? "pixels:unrecognised" : "pixels"), isClothing: true };
}

function fromVision(v: VisionOut, palette: PaletteColor[]): Detection {
  const sub = resolveGarment(v.category, v.garmentType ?? "", v.description ?? "", v.name ?? "");
  const named = getColor(v.primaryColor) ?? getColor(palette[0]?.name) ?? NAMED_COLORS[0];
  // Use the measured cluster closest to the model's colour name (lighting-robust naming, measured hex)
  const measured = palette.map((p) => ({ p, d: colorDistance(p.hex, named.hex) })).sort((a, b) => a.d - b.d)[0];
  const primaryHex = measured && measured.d < 25 ? measured.p.hex : named.hex;
  const secondary = new Set<string>([...(v.secondaryColors ?? []), ...palette.filter((p) => p.share >= 0.12).map((p) => p.name)]);
  secondary.delete(named.name);
  return {
    name: cleanName(v.name, sub.label, named.label),
    categoryId: sub.category, // trust the subcategory → category mapping
    subcategory: sub.id,
    primaryColor: named.name,
    primaryHex,
    secondaryColors: [...secondary].filter((c) => getColor(c)).slice(0, 3),
    pattern: (PATTERNS as readonly string[]).includes(v.pattern) ? v.pattern : "plain",
    material: v.material && v.material !== "unknown" && (MATERIALS as readonly string[]).includes(v.material) ? v.material : null,
    fit: v.fit && (FITS as readonly string[]).includes(v.fit) ? v.fit : null,
    styles: [...new Set((v.styles ?? []).filter((s) => STYLE_KEYS.includes(s)))].slice(0, 4),
    seasons: [...new Set((v.seasons ?? []).filter((s) => (SEASONS as readonly string[]).includes(s)))],
    // Blend the model guess with the garment-type default (small VLMs are noisy on formality)
    formality: Math.min(5, Math.max(1, Math.round(((v.formality || sub.formality) + sub.formality) / 2))),
    warmth: sub.warmth,
    confidence: null, // small VLMs don't produce calibrated confidence; we don't display a fake number
    source: `vision:${VISION_MODEL}`,
    palette,
  };
}

/** Use the model's name unless it's too generic (e.g. "pants"); then compose colour + type. */
function cleanName(name: string | undefined, subLabel: string, colourLabel: string) {
  const n = (name ?? "").trim().replace(/^(a|an|the)\s+/i, "");
  const words = n.split(/\s+/).filter(Boolean);
  const junk = /^(is\s*clothing|not\s+applicable|n\/?a|unknown|none|null|item|clothing( item)?|garment|image|photo)$/i.test(n) || /[{}":]|^is[A-Z]/.test(n);
  if (!junk && words.length >= 2 && n.length <= 60) return n.charAt(0).toUpperCase() + n.slice(1);
  return `${colourLabel.split(" /")[0]} ${subLabel.toLowerCase()}`;
}

/** Fallback when no vision model is available: measured colours only; user confirms the rest. */
function fromPixels(palette: PaletteColor[], source = "pixels"): Detection {
  const primary = palette[0] ?? { hex: "#8E8E8B", name: "grey", share: 1 };
  const label = getColor(primary.name)?.label ?? primary.name;
  return {
    name: `${label} item`,
    categoryId: "tops",
    subcategory: "t-shirt",
    primaryColor: primary.name,
    primaryHex: primary.hex,
    secondaryColors: palette.slice(1).filter((p) => p.share >= 0.12).map((p) => p.name).slice(0, 3),
    pattern: "plain",
    material: null,
    fit: null,
    styles: [],
    seasons: ["spring", "summer", "autumn", "winter"],
    formality: 2,
    warmth: 1,
    confidence: null,
    source,
    palette,
  };
}
