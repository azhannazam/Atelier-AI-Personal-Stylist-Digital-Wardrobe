import { z } from "zod";
import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, notFound } from "@/lib/errors";
import { markWorn, unmarkWorn } from "@/lib/stylist";
import { dateString } from "@/lib/validation";
import { getOwnedOutfit, parseDate } from "@/lib/wardrobe";

const patch = z.object({ worn: z.boolean(), today: dateString.optional() });

/** Mark a planned outfit as worn (records history, updates wear counts). */
export const PATCH = route<{ date: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const date = dateString.parse((await params).date);
  const { worn, today } = patch.parse(await readJson(req));
  const entry = await db.weeklyPlanEntry.findUnique({ where: { userId_date: { userId: user.id, date: parseDate(date) } } });
  if (!entry?.outfitId) throw notFound("Planned outfit");
  const outfit = await getOwnedOutfit(user.id, entry.outfitId);
  if (!outfit) throw notFound("Outfit");
  if (worn) {
    // The client sends its local date; it must be within a day of the server's UTC date (time zones).
    const serverToday = new Date().toISOString().slice(0, 10);
    const dayMs = 86400_000;
    const clientToday = today && Math.abs(parseDate(today).getTime() - parseDate(serverToday).getTime()) <= dayMs ? today : serverToday;
    if (date > clientToday) throw badRequest("You can't mark a future day as worn.");
    await markWorn(user.id, outfit, parseDate(date), "planner");
  } else {
    await unmarkWorn(user.id, outfit, parseDate(date));
  }
  return { ok: true, worn };
});

export const DELETE = route<{ date: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const date = dateString.parse((await params).date);
  await db.weeklyPlanEntry.deleteMany({ where: { userId: user.id, date: parseDate(date) } });
  return { ok: true };
});
