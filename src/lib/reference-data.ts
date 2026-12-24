import "server-only";
import { db } from "@/lib/db";
import { CATEGORIES } from "@/lib/fashion/taxonomy";

let ready: Promise<void> | null = null;

/** Idempotently ensure reference tables (clothing categories) exist. Runs once per process. */
export function ensureReferenceData() {
  ready ??= (async () => {
    const count = await db.clothingCategory.count();
    if (count >= CATEGORIES.length) return;
    for (const c of CATEGORIES) {
      await db.clothingCategory.upsert({ where: { id: c.id }, create: { id: c.id, name: c.name, sortOrder: c.sortOrder }, update: { name: c.name, sortOrder: c.sortOrder } });
    }
  })().catch((e) => { ready = null; throw e; });
  return ready;
}
