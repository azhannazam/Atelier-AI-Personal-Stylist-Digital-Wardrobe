import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";
import { generateInviteCode, hashInviteCode } from "../src/lib/invite-code";

/** Note on every invite the tests create, so cleanup can find them. */
export const TEST_INVITE_NOTE = "e2e-test";

/** Playwright doesn't load .env; read DATABASE_URL / STORAGE_DIR from it if they aren't set. */
export function loadEnv() {
  const envFile = path.resolve(".env");
  if (!fs.existsSync(envFile)) return;
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(DATABASE_URL|STORAGE_DIR)\s*=\s*"?([^"]*)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

let client: PrismaClient | undefined;
export function testDb() {
  if (!client) {
    loadEnv();
    client = new PrismaClient();
  }
  return client;
}

/** A fresh single-use invite in the test database. `expired` makes one that's already past its date. */
export async function createTestInvite({ expired = false } = {}) {
  const code = generateInviteCode();
  await testDb().invite.create({
    data: { codeHash: hashInviteCode(code), note: TEST_INVITE_NOTE, expiresAt: new Date(Date.now() + (expired ? -60_000 : 60 * 60_000)) },
  });
  return code;
}
