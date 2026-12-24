import type { SavedInspiration } from "@prisma/client";
import { imageUrl } from "@/lib/storage";

export function serializeInspiration(i: SavedInspiration) {
  return { id: i.id, title: i.title, kind: i.kind, imageUrl: imageUrl(i.imagePath), sourceUrl: i.sourceUrl, styleKey: i.styleKey, notes: i.notes, analysis: i.analysis, createdAt: i.createdAt.toISOString() };
}
export type InspirationDTO = ReturnType<typeof serializeInspiration>;
