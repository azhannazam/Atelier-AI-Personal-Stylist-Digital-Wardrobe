import "server-only";
import sharp, { type Metadata } from "sharp";
import { nearestNamedColor, rgbToHex, rgbToLab, type RGB } from "@/lib/fashion/colors";
import { ApiError } from "@/lib/errors";

const ALLOWED = new Set(["jpeg", "png", "webp", "gif", "tiff", "heif"]);
export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_MB ?? 10) * 1024 * 1024;

export interface ProcessedImage {
  display: Buffer; // webp, max 1400px, EXIF/GPS stripped
  thumb: Buffer; // webp, 480px
  width: number;
  height: number;
  hasAlpha: boolean;
}

/**
 * Validate by content (not by filename/MIME claimed by the client), auto-rotate,
 * strip all metadata (including GPS location) and normalise to WebP.
 */
export async function processUpload(input: Buffer): Promise<ProcessedImage> {
  if (input.length > MAX_UPLOAD_BYTES) throw new ApiError(413, `Image is too large (max ${MAX_UPLOAD_BYTES / 1024 / 1024} MB).`);
  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: 50_000_000 }).metadata();
  } catch {
    throw new ApiError(415, "That file isn't a supported image. Please upload a JPEG, PNG, WebP or AVIF photo.");
  }
  if (!meta.format || !ALLOWED.has(meta.format)) {
    throw new ApiError(415, meta.format === "heif" ? "HEIC photos aren't supported on this server — please export as JPEG." : "Unsupported image format. Use JPEG, PNG, WebP or AVIF.");
  }
  const base = sharp(input, { limitInputPixels: 50_000_000, animated: false }).rotate(); // rotate() applies EXIF orientation; metadata is dropped by default
  const display = await base.clone().resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
  const thumb = await base.clone().resize({ width: 480, height: 480, fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  return { display: display.data, thumb, width: display.info.width, height: display.info.height, hasAlpha: !!meta.hasAlpha };
}

export interface PaletteColor {
  hex: string;
  name: string;
  share: number;
}

/**
 * Dominant colours of the garment. Background pixels are excluded using alpha (when the
 * background was removed) or by estimating the background colour from the image border.
 * k-means in CIELAB space.
 */
export async function extractPalette(input: Buffer, k = 4): Promise<PaletteColor[]> {
  const { data, info } = await sharp(input).rotate().resize(96, 96, { fit: "inside" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const px: RGB[] = [];
  const border: RGB[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const rgb: RGB = [data[i], data[i + 1], data[i + 2]];
    if (data[i + 3] < 128) continue;
    if (x < 3 || y < 3 || x >= w - 3 || y >= h - 3) border.push(rgb);
    px.push(rgb);
  }
  let pixels = px;
  const hadAlphaBg = px.length < w * h * 0.9;
  if (!hadAlphaBg && border.length) {
    // Estimate background as the median border colour and drop pixels close to it.
    const med = (ch: number) => border.map((b) => b[ch]).sort((a, b) => a - b)[Math.floor(border.length / 2)];
    const bgLab = rgbToLab([med(0), med(1), med(2)]);
    const centre = px.filter((p) => {
      const l = rgbToLab(p);
      return Math.hypot(l[0] - bgLab[0], l[1] - bgLab[1], l[2] - bgLab[2]) > 14;
    });
    if (centre.length > px.length * 0.08) pixels = centre;
  }
  if (!pixels.length) return [];
  const labs = pixels.map(rgbToLab);
  // k-means++-lite: deterministic seeds spread through the sorted lightness range
  const sorted = labs.map((l, i) => ({ l, i })).sort((a, b) => a.l[0] - b.l[0]);
  let centroids = Array.from({ length: k }, (_, j) => sorted[Math.floor(((j + 0.5) / k) * sorted.length)].l.slice() as number[]);
  const assign = new Array(labs.length).fill(0);
  for (let iter = 0; iter < 12; iter++) {
    for (let i = 0; i < labs.length; i++) {
      let best = 0, bd = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const d = (labs[i][0] - centroids[c][0]) ** 2 + (labs[i][1] - centroids[c][1]) ** 2 + (labs[i][2] - centroids[c][2]) ** 2;
        if (d < bd) { bd = d; best = c; }
      }
      assign[i] = best;
    }
    centroids = centroids.map((c, ci) => {
      const members = labs.filter((_, i) => assign[i] === ci);
      if (!members.length) return c;
      return [0, 1, 2].map((d) => members.reduce((s, m) => s + m[d], 0) / members.length);
    });
  }
  const clusters = centroids.map((_, ci) => {
    const idx = assign.map((a, i) => (a === ci ? i : -1)).filter((i) => i >= 0);
    const rgb: RGB = [0, 1, 2].map((d) => idx.reduce((s, i) => s + pixels[i][d], 0) / Math.max(1, idx.length)) as RGB;
    return { hex: rgbToHex(rgb), share: idx.length / pixels.length };
  }).filter((c) => c.share > 0.04).sort((a, b) => b.share - a.share);
  // merge clusters that map to the same named colour
  const merged = new Map<string, PaletteColor>();
  for (const c of clusters) {
    const name = nearestNamedColor(c.hex).name;
    const prev = merged.get(name);
    if (prev) prev.share += c.share;
    else merged.set(name, { hex: c.hex, name, share: c.share });
  }
  return [...merged.values()].sort((a, b) => b.share - a.share);
}
