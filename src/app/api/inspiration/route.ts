import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest } from "@/lib/errors";
import { processUpload } from "@/lib/images";
import { saveFile } from "@/lib/storage";
import { serializeInspiration } from "@/lib/inspiration-dto";
import { inspirationLinkSchema } from "@/lib/validation";
import { z } from "zod";
import { STYLE_KEYS } from "@/lib/fashion/styles";

export const GET = route(async () => {
  const user = await requireApiUser();
  const rows = await db.savedInspiration.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 200 });
  return { inspirations: rows.map(serializeInspiration) };
});

const styleGuideSchema = z.object({ kind: z.literal("style-guide"), styleKey: z.string().refine((s) => STYLE_KEYS.includes(s)), title: z.string().trim().min(1).max(120) });

/**
 * Save inspiration. Three kinds:
 *  - multipart upload of the user's own reference photo
 *  - a link (e.g. a Pinterest pin) stored as a reference only — never fetched or scraped
 *  - a built-in style guide
 */
export const POST = route(async (req) => {
  const user = await requireApiUser();
  const type = req.headers.get("content-type") ?? "";
  if (type.startsWith("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw badRequest("Attach a reference photo.");
    const title = String(form.get("title") ?? "").trim().slice(0, 120) || "Reference look";
    const sourceRaw = String(form.get("sourceUrl") ?? "").trim();
    let sourceUrl: string | null = null;
    if (sourceRaw) {
      const parsed = z.url({ protocol: /^https?$/ }).max(2000).safeParse(sourceRaw);
      if (!parsed.success) throw badRequest("The source link must be a full web address starting with http:// or https://.");
      sourceUrl = parsed.data;
    }
    const processed = await processUpload(Buffer.from(await file.arrayBuffer()));
    const imagePath = await saveFile(user.id, processed.display, "webp", "insp");
    const row = await db.savedInspiration.create({
      data: { userId: user.id, title, kind: "upload", imagePath, sourceUrl },
    });
    return { inspiration: serializeInspiration(row) };
  }
  const body = await readJson(req);
  const guide = styleGuideSchema.safeParse(body);
  if (guide.success) {
    const existing = await db.savedInspiration.findFirst({ where: { userId: user.id, kind: "style-guide", styleKey: guide.data.styleKey } });
    if (existing) return { inspiration: serializeInspiration(existing) };
    const row = await db.savedInspiration.create({ data: { userId: user.id, title: guide.data.title, kind: "style-guide", styleKey: guide.data.styleKey } });
    return { inspiration: serializeInspiration(row) };
  }
  const link = inspirationLinkSchema.parse(body);
  const row = await db.savedInspiration.create({ data: { userId: user.id, title: link.title, kind: "link", sourceUrl: link.sourceUrl, notes: link.notes ?? null } });
  return { inspiration: serializeInspiration(row) };
});
