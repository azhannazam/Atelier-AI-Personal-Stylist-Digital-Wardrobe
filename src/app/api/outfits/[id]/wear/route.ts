import { z } from "zod";
import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { notFound } from "@/lib/errors";
import { markWorn } from "@/lib/stylist";
import { dateString } from "@/lib/validation";
import { getOwnedOutfit, parseDate } from "@/lib/wardrobe";

const schema = z.object({ date: dateString.optional(), source: z.enum(["today", "planner", "manual"]).default("today") });

export const POST = route<{ id: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const o = await getOwnedOutfit(user.id, (await params).id);
  if (!o) throw notFound("Outfit");
  const { date, source } = schema.parse(await readJson(req));
  const entry = await markWorn(user.id, o, date ? parseDate(date) : new Date(), source);
  return { ok: true, wornOn: entry.wornOn.toISOString().slice(0, 10) };
});
