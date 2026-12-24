import type { Prisma } from "@prisma/client";
import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ApiError, badRequest } from "@/lib/errors";
import { MAX_UPLOAD_BYTES, processUpload } from "@/lib/images";
import { rateLimit } from "@/lib/rate-limit";
import { removeBackground } from "@/lib/services/bg-removal";
import { recognizeClothing } from "@/lib/services/recognition";
import { deleteFile, saveFile } from "@/lib/storage";
import { ensureReferenceData } from "@/lib/reference-data";
import { serializeItem } from "@/lib/wardrobe";
import { getSubcategory } from "@/lib/fashion/taxonomy";

const SORTS: Record<string, Prisma.WardrobeItemOrderByWithRelationInput> = {
  newest: { createdAt: "desc" },
  oldest: { createdAt: "asc" },
  name: { name: "asc" },
  "most-worn": { wearCount: "desc" },
  "least-worn": { wearCount: "asc" },
  color: { primaryColor: "asc" },
  formality: { formality: "desc" },
};

export const GET = route(async (req) => {
  const user = await requireApiUser();
  const sp = req.nextUrl.searchParams;
  const where: Prisma.WardrobeItemWhereInput = { userId: user.id, archived: sp.get("archived") === "1" };
  const category = sp.get("category");
  if (category) where.categoryId = category;
  const color = sp.get("color");
  if (color) where.OR = [{ primaryColor: color }, { secondaryColors: { has: color } }];
  const style = sp.get("style");
  if (style) where.styles = { has: style };
  const season = sp.get("season");
  if (season) where.seasons = { has: season };
  const status = sp.get("status");
  if (status === "review" || status === "ready") where.status = status;
  const q = sp.get("q")?.trim();
  if (q) where.AND = [{ OR: [{ name: { contains: q, mode: "insensitive" } }, { brand: { contains: q, mode: "insensitive" } }, { subcategory: { contains: q.toLowerCase() } }, { notes: { contains: q, mode: "insensitive" } }] }];
  const sort = sp.get("sort") ?? "newest";
  const [items, counts, review, samples] = await Promise.all([
    db.wardrobeItem.findMany({ where, orderBy: SORTS[sort] ?? SORTS.newest, take: 500 }),
    db.wardrobeItem.groupBy({ by: ["categoryId"], where: { userId: user.id, archived: false }, _count: true }),
    db.wardrobeItem.count({ where: { userId: user.id, archived: false, status: "review" } }),
    db.wardrobeItem.count({ where: { userId: user.id, isSample: true } }),
  ]);
  // Postgres default collation may sort capitals first; sort names case-insensitively here.
  if (sort === "name") items.sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  return {
    items: items.map(serializeItem),
    counts: Object.fromEntries(counts.map((c) => [c.categoryId, c._count])),
    needsReview: review,
    sampleCount: samples,
  };
});

/**
 * Upload one photo → validate & sanitise → optional background removal →
 * local AI recognition → item created for the user to confirm/edit.
 */
export const POST = route(async (req) => {
  const user = await requireApiUser();
  if (!rateLimit(`upload:${user.id}`, 120, 60 * 60_000)) throw badRequest("Upload limit reached for this hour.");
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_UPLOAD_BYTES + 1024 * 64) throw new ApiError(413, `Image is too large (max ${MAX_UPLOAD_BYTES / 1024 / 1024} MB).`);
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw badRequest("Attach a photo in the 'file' field.");
  const removeBg = form?.get("removeBackground") !== "false";

  const processed = await processUpload(Buffer.from(await file.arrayBuffer()));
  let display = processed.display;
  let thumb = processed.thumb;
  let bgRemoved = false;
  if (removeBg) {
    const cut = await removeBackground(processed.display);
    if (cut) {
      const sharp = (await import("sharp")).default;
      display = await sharp(cut).webp({ quality: 86 }).toBuffer();
      thumb = await sharp(cut).resize({ width: 480, height: 480, fit: "inside" }).webp({ quality: 80 }).toBuffer();
      bgRemoved = true;
    }
  }
  const detection = await recognizeClothing(display);

  const [imagePath, thumbPath, originalPath] = await Promise.all([
    saveFile(user.id, display, "webp", "item"),
    saveFile(user.id, thumb, "webp", "thumb"),
    bgRemoved ? saveFile(user.id, processed.display, "webp", "orig") : Promise.resolve(null),
  ]);
  const visionUsed = detection.source.startsWith("vision");
  await ensureReferenceData();
  const item = await db.wardrobeItem.create({
    data: {
      userId: user.id,
      name: detection.name,
      categoryId: detection.categoryId,
      subcategory: detection.subcategory,
      primaryColor: detection.primaryColor,
      primaryHex: detection.primaryHex,
      secondaryColors: detection.secondaryColors,
      pattern: detection.pattern,
      material: detection.material,
      fit: detection.fit,
      styles: detection.styles,
      seasons: detection.seasons.length ? detection.seasons : ["spring", "summer", "autumn", "winter"],
      formality: detection.formality,
      warmth: getSubcategory(detection.subcategory)?.warmth ?? detection.warmth,
      imagePath,
      thumbPath,
      originalPath: originalPath ?? imagePath,
      bgRemoved,
      // Items always start in review so the user confirms what the AI detected.
      status: "review",
      aiSource: detection.source,
      aiRaw: { confidence: detection.confidence, palette: detection.palette, isClothing: detection.isClothing } as unknown as Prisma.InputJsonValue,
    },
  }).catch(async (err) => {
    // Don't leave orphaned photos on disk if the database write fails.
    await Promise.all([deleteFile(imagePath), deleteFile(thumbPath), deleteFile(originalPath)]);
    throw err;
  });
  return {
    item: serializeItem(item),
    detection: { source: detection.source, aiUsed: visionUsed, confidence: detection.confidence, isClothing: detection.isClothing, bgRemoved },
  };
});
