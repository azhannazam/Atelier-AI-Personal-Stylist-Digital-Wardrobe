/**
 * Manage sign-up invites (used when INVITE_ONLY=true).
 *
 *   npm run invite -- create [--note "Aisha"] [--days 14]   new single-use code (shown once)
 *   npm run invite -- list                                  all invites and their status
 *   npm run invite -- revoke <id>                           cancel an unused invite
 *
 * Set PUBLIC_URL in .env (e.g. https://your-pc.tail1234.ts.net) to also print a sign-up link.
 */
import { parseArgs } from "node:util";
import { PrismaClient } from "@prisma/client";
import { generateInviteCode, hashInviteCode } from "../src/lib/invite-code";

const db = new PrismaClient();
// Strict parsing: unknown options or an option without a value is an error, never silently ignored.
let parsed: ReturnType<typeof parse>;
function parse() {
  return parseArgs({ args: process.argv.slice(2), allowPositionals: true, strict: true, options: { note: { type: "string" }, days: { type: "string" } } });
}
try {
  parsed = parse();
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
const [command, ...rest] = parsed.positionals;
const flag = (name: "note" | "days") => parsed.values[name];

async function create() {
  const days = Number(flag("days") ?? 14);
  const rawNote = flag("note");
  if (rawNote !== undefined && (!rawNote.trim() || rawNote.startsWith("--"))) throw new Error("--note needs a name, e.g. --note \"Aisha\".");
  if (!Number.isInteger(days) || days < 1 || days > 365) throw new Error("--days must be a whole number from 1 to 365.");
  const note = rawNote?.trim().slice(0, 80);
  const code = generateInviteCode();
  const invite = await db.invite.create({ data: { codeHash: hashInviteCode(code), note, expiresAt: new Date(Date.now() + days * 86_400_000) } });
  console.log(`\nInvite code${note ? ` for ${note}` : ""}:  ${code}`);
  const base = process.env.PUBLIC_URL?.replace(/\/+$/, "");
  if (base) console.log(`Sign-up link:  ${base}/register?invite=${encodeURIComponent(code)}`);
  console.log(`Single use. Expires ${invite.expiresAt.toLocaleDateString()}. It can't be shown again, so copy it now.\n`);
}

async function list() {
  const invites = await db.invite.findMany({ orderBy: { createdAt: "desc" }, include: { usedBy: { select: { name: true, email: true } } } });
  if (!invites.length) return console.log("No invites yet. Create one with: npm run invite -- create --note \"Name\"");
  const now = new Date();
  console.table(invites.map((i) => ({
    id: i.id,
    note: i.note ?? "",
    status: i.usedAt ? "used" : i.expiresAt <= now ? "expired" : "open",
    usedBy: i.usedBy ? `${i.usedBy.name} <${i.usedBy.email}>` : i.usedAt ? "(account deleted)" : "",
    expires: i.expiresAt.toLocaleDateString(),
  })));
}

async function revoke() {
  const id = rest[0];
  if (!id) throw new Error("Usage: npm run invite -- revoke <id>   (ids are shown by: npm run invite -- list)");
  const { count } = await db.invite.deleteMany({ where: { id, usedAt: null } });
  console.log(count ? "Invite revoked." : "No unused invite with that id. Used invites stay as a record.");
}

const commands: Record<string, () => Promise<unknown>> = { create, list, revoke };
const run = commands[command ?? ""];
if (!run) {
  console.log("Usage: npm run invite -- create [--note \"Name\"] [--days 14] | list | revoke <id>");
  process.exitCode = 1;
} else {
  run().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; }).finally(() => db.$disconnect());
}
