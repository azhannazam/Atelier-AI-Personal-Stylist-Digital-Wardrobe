/**
 * Seeds reference data only (clothing categories). No fake users or items are created.
 * Development sample wardrobe items can be added per-user from the app ("Try with a sample wardrobe").
 */
import { PrismaClient } from "@prisma/client";
import { CATEGORIES } from "../src/lib/fashion/taxonomy";

const db = new PrismaClient();

async function main() {
  for (const c of CATEGORIES) {
    await db.clothingCategory.upsert({ where: { id: c.id }, create: { id: c.id, name: c.name, sortOrder: c.sortOrder }, update: { name: c.name, sortOrder: c.sortOrder } });
  }
  console.log(`Seeded ${CATEGORIES.length} clothing categories.`);
}

main().finally(() => db.$disconnect());
