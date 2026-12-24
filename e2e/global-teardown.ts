import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";
import { TEST_EMAIL } from "./fixtures";

/**
 * Safety net: removes any throwaway e2e accounts (and their photo folders) that a crashed or
 * interrupted test left behind. Only emails matching e2e-<12 hex>@example.com are touched.
 */
export default async function globalTeardown() {
  // Playwright doesn't load .env; read DATABASE_URL / STORAGE_DIR from it if they aren't set.
  const envFile = path.resolve(".env");
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*(DATABASE_URL|STORAGE_DIR)\s*=\s*"?([^"]*)"?\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
  }
  if (!process.env.DATABASE_URL) return;

  const db = new PrismaClient();
  try {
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
