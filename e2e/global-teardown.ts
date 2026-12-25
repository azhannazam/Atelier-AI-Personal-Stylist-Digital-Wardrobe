import fs from "node:fs";
import path from "node:path";
import { TEST_INVITE_NOTE, loadEnv, testDb } from "./db";
import { TEST_EMAIL } from "./fixtures";

/**
 * Safety net: removes any throwaway e2e accounts (and their photo folders) that a crashed or
 * interrupted test left behind, plus every invite the tests created. Only emails matching e2e-<12 hex>@example.com are touched.
 */
export default async function globalTeardown() {
  loadEnv();
  if (!process.env.DATABASE_URL) return;

  const db = testDb();
  try {
    await db.invite.deleteMany({ where: { note: TEST_INVITE_NOTE } });
    const candidates = await db.user.findMany({ where: { email: { startsWith: "e2e-", endsWith: "@example.com" } }, select: { id: true, email: true } });
    const leftovers = candidates.filter((u) => TEST_EMAIL.test(u.email));
    if (!leftovers.length) return;
    await db.user.deleteMany({ where: { id: { in: leftovers.map((u) => u.id) } } });
    const storage = path.resolve(process.env.STORAGE_DIR ?? "./storage", "users");
    for (const u of leftovers) {
      if (/^[a-z0-9]+$/i.test(u.id)) fs.rmSync(path.join(storage, u.id), { recursive: true, force: true });
    }
    console.warn(`[e2e] cleaned up ${leftovers.length} leftover test account(s)`);
  } finally {
    await db.$disconnect();
  }
}
