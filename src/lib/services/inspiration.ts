import "server-only";
import sharp from "sharp";
import { getColor, NAMED_COLORS } from "@/lib/fashion/colors";
import type { ReferenceAnalysis } from "@/lib/fashion/recreate";
import { STYLE_KEYS, getStyle } from "@/lib/fashion/styles";
import { CATEGORY_IDS, FITS, PATTERNS, resolveGarment } from "@/lib/fashion/taxonomy";
import { extractPalette } from "@/lib/images";
import { chat, parseJson, VISION_MODEL } from "./ollama";

/**
 * Component 4 — Fashion Inspiration Analysis.
 * Analyses a user-provided reference photo with the local vision model. The photo is the
 * user's own upload; nothing is fetched from Pinterest or any other site.
 */
const colorNames = NAMED_COLORS.map((c) => c.name);
const SCHEMA = {
  type: "object",
  properties: {
    aesthetic: { type: "string", description: "Short name of the overall look" },
    styles: { type: "array", items: { type: "string", enum: STYLE_KEYS }, minItems: 1, maxItems: 3 },
    formality: { type: "integer", minimum: 1, maximum: 5 },
    silhouette: { type: "string" },
    stylingTechniques: { type: "array", items: { type: "string" }, maxItems: 5 },
    items: {
      type: "array",
      maxItems: 10,
      items: {
        type: "object",
        properties: {
          category: { type: "string", enum: CATEGORY_IDS },
          garmentType: { type: "string", description: "Specific type in plain words, e.g. 'wide-leg trousers', 'oxford shirt', 'hijab', 'chelsea boots'" },
          color: { type: "string", enum: colorNames },
          pattern: { type: "string", enum: [...PATTERNS] },
          fit: { type: "string", enum: [...FITS, "not-applicable"] },
          description: { type: "string" },
        },
        required: ["category", "garmentType", "color", "pattern", "fit", "description"],
      },
    },
    isOutfit: { type: "boolean" },
  },
  required: ["aesthetic", "styles", "formality", "silhouette", "stylingTechniques", "items", "isOutfit"],
};

const PROMPT = `You are a professional fashion stylist analysing an outfit inspiration photo.
List every visible clothing item, shoe and accessory (tops, bottoms, outerwear, shoes, belts, watches, jewellery, bags, hats, hijab/tudung, glasses).
For each item give its category, the specific garment type in plain words, main colour, pattern, fit and a short description.
Then describe the overall aesthetic (choose up to 3 style keys), the silhouette (proportions/shape) and the styling techniques used (e.g. tucked shirt, rolled sleeves, tonal palette, layering).
Describe clothes only — never comment on the person's body, face or appearance.
If the image does not show an outfit, set isOutfit to false. Return JSON only.`;

interface VisionOut {
  aesthetic: string; styles: string[]; formality: number; silhouette: string; stylingTechniques: string[];
  items: { category: string; garmentType: string; color: string; pattern: string; fit: string; description: string }[];
  isOutfit: boolean;
}

export async function analyseReference(image: Buffer): Promise<{ analysis: ReferenceAnalysis; isOutfit: boolean; aiUsed: boolean }> {
  const palette = (await extractPalette(image, 6).catch(() => [])).slice(0, 6).map((p) => ({ name: p.name, hex: p.hex }));
  // Downscale for the model: keeps image tokens well inside the context window and runs faster.
  const forModel = await sharp(image).resize(896, 896, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 85 }).toBuffer().catch(() => image);
  const res = await chat({
    model: VISION_MODEL,
    messages: [{ role: "user", content: PROMPT, images: [forModel.toString("base64")] }],
    format: SCHEMA,
    temperature: 0.15,
    timeoutMs: 150_000,
    numCtx: 8192,
    numPredict: 1200,
  });
  const v = res ? parseJson<VisionOut>(res.content) : null;
  if (v && Array.isArray(v.items)) {
    const items = v.items
      .filter((i) => getColor(i.color))
      .map((i) => {
        const sub = resolveGarment(i.category, i.garmentType ?? "", i.description ?? "");
        return {
          category: sub.category,
          subcategory: sub.id,
          color: i.color,
          hex: getColor(i.color)!.hex,
          pattern: (PATTERNS as readonly string[]).includes(i.pattern) ? i.pattern : "plain",
          fit: (FITS as readonly string[]).includes(i.fit) ? i.fit : null,
          description: i.description?.slice(0, 200) ?? null,
        };
      });
    const garmentPalette = [...new Map(items.map((i) => [i.color, { name: i.color, hex: i.hex }])).values()];
    const isNone = (t?: string | null) => !t || /^(none|n\/a|null|unknown|-)$/i.test(t.trim());
    if (v.isOutfit === false || (!items.length && isNone(v.aesthetic))) {
      // Not an outfit: keep only the measured palette; never store the model's filler text ("None") as an analysis.
      return {
        isOutfit: false,
        aiUsed: true,
        analysis: { aesthetic: "No outfit detected", styles: [], palette, items: [], silhouette: null, stylingTechniques: [], formality: 3, source: "vision" },
      };
    }
    return {
      isOutfit: true,
      aiUsed: true,
      analysis: {
        aesthetic: ((!isNone(v.aesthetic) && v.aesthetic) || getStyle(v.styles?.[0] ?? "")?.label || "Reference look").slice(0, 80),
        styles: [...new Set((v.styles ?? []).filter((s) => STYLE_KEYS.includes(s)))].slice(0, 3),
        palette: garmentPalette.length ? garmentPalette : palette,
        items,
        silhouette: isNone(v.silhouette) ? null : v.silhouette.slice(0, 200),
        stylingTechniques: [...new Set((v.stylingTechniques ?? []).filter((t) => !isNone(t)).map((t) => t.slice(0, 160)))].slice(0, 5),
        formality: Math.min(5, Math.max(1, Math.round(v.formality || 3))),
        source: "vision",
      },
    };
  }
  // No vision model: return the measured palette; the user lists the items manually.
  return {
    isOutfit: true,
    aiUsed: false,
    analysis: { aesthetic: "Reference look", styles: [], palette, items: [], silhouette: null, stylingTechniques: [], formality: 3, source: "pixels" },
  };
}
