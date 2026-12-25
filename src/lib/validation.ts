import { z } from "zod";
import { COLOR_MAP } from "@/lib/fashion/colors";
import { STYLE_KEYS, OCCASION_MAP } from "@/lib/fashion/styles";
import { CATEGORY_IDS, FITS, MATERIALS, PATTERNS, SEASONS, SUBCATEGORY_MAP } from "@/lib/fashion/taxonomy";

const colorName = z.string().refine((c) => COLOR_MAP.has(c), "Unknown colour");
const styleKey = z.string().refine((s) => STYLE_KEYS.includes(s), "Unknown style");
const occasionKey = z.string().refine((o) => OCCASION_MAP.has(o), "Unknown occasion");
const shortText = (max: number) => z.string().trim().max(max);
const id = z.string().min(1).max(64);

export const registerSchema = z.object({
  name: shortText(80).min(1, "Please enter your name"),
  email: z.email("Please enter a valid email").max(254).transform((e) => e.toLowerCase()),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  inviteCode: z.string().trim().max(40, "That invite code isn't valid, has expired or has already been used.").optional(),
});

export const loginSchema = z.object({
  email: z.email("Please enter a valid email").max(254).transform((e) => e.toLowerCase()),
  password: z.string().min(1, "Please enter your password").max(128),
});

export const profileSchema = z.object({
  styles: z.array(styleKey).max(16).default([]),
  favoriteColors: z.array(colorName).max(20).default([]),
  dislikedColors: z.array(colorName).max(20).default([]),
  heightCm: z.number({ error: "Height must be a number" }).int("Height must be a whole number of cm").min(100, "Height must be between 100 and 250 cm").max(250, "Height must be between 100 and 250 cm").nullable().optional(),
  bodyNotes: shortText(500).nullable().optional(),
  preferredFit: z.enum(["slim", "regular", "relaxed", "oversized"]).nullable().optional(),
  budgetMin: z.number().int("Budget must be a whole number").min(0, "Budget can't be negative").max(100000, "Budget is too large").nullable().optional(),
  budgetMax: z.number().int("Budget must be a whole number").min(0, "Budget can't be negative").max(100000, "Budget is too large").nullable().optional(),
  lifestyle: shortText(40).nullable().optional(),
  activities: z.array(shortText(40)).max(20).default([]),
  preferredBrands: z.array(shortText(60)).max(30).default([]),
  goals: z.array(shortText(80)).max(12).default([]),
  defaultOccasion: occasionKey.default("casual-day"),
  comfortPriority: z.number().int().min(1).max(5).default(3),
  city: shortText(120).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  onboardingCompleted: z.boolean().optional(),
}).refine((p) => p.budgetMin == null || p.budgetMax == null || p.budgetMin <= p.budgetMax, { message: "Budget minimum must be below maximum", path: ["budgetMax"] })
  .refine((p) => !p.favoriteColors.some((c) => p.dislikedColors.includes(c)), { message: "A colour can't be both a favourite and disliked", path: ["dislikedColors"] });

/** Confirm several reviewed items at once (ids are database ids; at most one upload batch). */
export const bulkConfirmSchema = z.object({
  ids: z.array(z.string().regex(/^[a-z0-9]{10,40}$/i, "Invalid item id")).min(1, "Select at least one item.").max(200, "Confirm at most 200 items at a time."),
});

export const itemUpdateSchema = z.object({
  name: shortText(100).min(1, "Give the item a name."),
  categoryId: z.enum(CATEGORY_IDS as [string, ...string[]]),
  subcategory: z.string().refine((s) => SUBCATEGORY_MAP.has(s), "Unknown subcategory"),
  primaryColor: colorName,
  primaryHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  secondaryColors: z.array(colorName).max(5),
  pattern: z.enum(PATTERNS),
  material: z.enum(MATERIALS).nullable().optional(),
  fit: z.enum(FITS).nullable().optional(),
  styles: z.array(styleKey).max(8),
  seasons: z.array(z.enum(SEASONS)).max(4),
  formality: z.number().int().min(1).max(5),
  warmth: z.number().int().min(0).max(5),
  brand: shortText(60).nullable().optional(),
  notes: shortText(500).nullable().optional(),
  status: z.enum(["review", "ready"]).optional(),
  archived: z.boolean().optional(),
}).partial().refine((v) => !v.subcategory || !v.categoryId || SUBCATEGORY_MAP.get(v.subcategory)?.category === v.categoryId, {
  message: "Subcategory does not belong to that category", path: ["subcategory"],
});

export const weatherInputSchema = z.object({
  temperatureC: z.number().min(-60).max(60),
  apparentC: z.number().min(-70).max(70).optional(),
  precipitationProbability: z.number().min(0).max(100).optional(),
  weatherCode: z.number().int().min(0).max(99).optional(),
  isDay: z.boolean().optional(),
  description: shortText(60).optional(),
  location: shortText(120).optional(),
  high: z.number().min(-60).max(60).optional(),
  low: z.number().min(-60).max(60).optional(),
});

export const generateSchema = z.object({
  occasion: occasionKey.nullable().optional(),
  styles: z.array(styleKey).max(3).default([]),
  colors: z.array(colorName).max(6).default([]),
  mustInclude: z.array(id).max(6).default([]),
  excludeSignatures: z.array(z.string().max(1000)).max(100).default([]),
  mode: z.enum(["best", "surprise"]).default("best"),
  count: z.number().int().min(1).max(6).default(3),
  comfort: z.number().int().min(1).max(5).optional(),
  formality: z.number().int().min(1).max(5).nullable().optional(),
  weather: weatherInputSchema.nullable().optional(),
});

export const feedbackSchema = z.object({ type: z.enum(["like", "dislike", "save", "unsave"]) });
export const swapSchema = z.object({ replaceId: id, withId: id.optional() });
export const improveSchema = z.object({ goal: z.enum(["better", "more-formal", "more-casual", "more-expensive", "more-minimalist", "more-colourful"]).default("better") });
export const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD").refine((s) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && d.getUTCFullYear() >= 2000 && d.getUTCFullYear() <= 2100;
}, "That isn't a valid calendar date.");

export const planUpsertSchema = z.object({
  date: dateString,
  occasion: occasionKey.optional(),
  outfitId: id.nullable().optional(),
  worn: z.boolean().optional(),
  notes: shortText(300).nullable().optional(),
});
const coord = { lat: z.number().min(-90).max(90).optional(), lon: z.number().min(-180).max(180).optional() };
export const planGenerateSchema = z.object({ date: dateString, occasion: occasionKey.optional(), style: styleKey.optional(), weather: weatherInputSchema.nullable().optional(), ...coord });
export const weekGenerateSchema = z.object({ weekStart: dateString, overwrite: z.boolean().default(false), ...coord, plan: z.array(z.object({ occasion: occasionKey, style: styleKey.optional() })).length(7).optional() });

export const referenceItemSchema = z.object({
  category: z.enum(CATEGORY_IDS as [string, ...string[]]),
  subcategory: z.string().refine((s) => SUBCATEGORY_MAP.has(s), "Unknown subcategory").nullable().optional(),
  color: colorName,
  hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
  pattern: z.enum(PATTERNS).nullable().optional(),
  fit: z.enum(FITS).nullable().optional(),
  material: z.enum(MATERIALS).nullable().optional(),
  description: shortText(200).nullable().optional(),
});
export const referenceAnalysisSchema = z.object({
  aesthetic: shortText(80),
  styles: z.array(styleKey).max(4),
  palette: z.array(z.object({ name: colorName, hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/) })).max(8),
  items: z.array(referenceItemSchema).max(12),
  silhouette: shortText(200).nullable().optional(),
  stylingTechniques: z.array(shortText(160)).max(8),
  formality: z.number().min(1).max(5).nullable().optional(),
  source: z.enum(["vision", "manual", "pixels"]),
});
export const recreateSchema = z.object({
  modifier: z.enum(["none", "more-casual", "more-formal", "only-owned", "cheaper", "more-minimalist"]).default("none"),
  analysis: referenceAnalysisSchema.optional(),
});
export const inspirationLinkSchema = z.object({
  title: shortText(120).min(1),
  sourceUrl: z.url().max(2000).refine((u) => /^https?:\/\//i.test(u), "Only http(s) links are allowed"),
  notes: shortText(500).nullable().optional(),
});
export const chatSchema = z.object({ message: shortText(2000).min(1, "Message is empty") });
