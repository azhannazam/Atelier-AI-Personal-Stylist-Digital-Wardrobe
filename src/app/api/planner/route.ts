import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest, notFound } from "@/lib/errors";
import { forecastForUser } from "@/lib/stylist";
import { dateString, planUpsertSchema } from "@/lib/validation";
import { formatDate, parseDate, serializeOutfit } from "@/lib/wardrobe";

const include = { outfit: { include: { items: { include: { item: true } }, history: true } } } as const;

/** Monday-start week view: ?start=YYYY-MM-DD */
export const GET = route(async (req) => {
  const user = await requireApiUser();
  const start = dateString.parse(req.nextUrl.searchParams.get("start") ?? "");
  const from = parseDate(start);
  const to = new Date(from.getTime() + 6 * 86400_000);
  const sp = req.nextUrl.searchParams;
  const lat = sp.get("lat") ? Number(sp.get("lat")) : null, lon = sp.get("lon") ? Number(sp.get("lon")) : null;
  const [entries, forecast] = await Promise.all([
    db.weeklyPlanEntry.findMany({ where: { userId: user.id, date: { gte: from, lte: to } }, include }),
    forecastForUser(user.id, lat, lon),
  ]);
  const byDate = new Map(entries.map((e) => [formatDate(e.date), e]));
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = formatDate(new Date(from.getTime() + i * 86400_000));
    const e = byDate.get(date);
    return {
      date,
      weather: forecast[date] ?? null,
      entry: e ? {
        id: e.id, occasion: e.occasion, worn: e.worn || !!e.outfit?.history.some((h) => formatDate(h.wornOn) === date), notes: e.notes,
        outfit: e.outfit ? serializeOutfit({ ...e.outfit, items: [...e.outfit.items].sort((a, b) => a.position - b.position) }) : null,
      } : null,
    };
  });
  return { start, days };
});

/** Create or update a day's plan (occasion, chosen outfit, notes). */
export const POST = route(async (req) => {
  const user = await requireApiUser();
  const data = planUpsertSchema.parse(await readJson(req));
  if (data.outfitId) {
    const o = await db.outfit.findFirst({ where: { id: data.outfitId, userId: user.id }, select: { id: true } });
    if (!o) throw notFound("Outfit");
  }
  const date = parseDate(data.date);
  const existing = await db.weeklyPlanEntry.findUnique({ where: { userId_date: { userId: user.id, date } } });
  if (!existing && !data.occasion) throw badRequest("Choose an occasion for this day.");
  const entry = await db.weeklyPlanEntry.upsert({
    where: { userId_date: { userId: user.id, date } },
    create: { userId: user.id, date, occasion: data.occasion!, outfitId: data.outfitId ?? null, notes: data.notes ?? null },
    update: {
      ...(data.occasion ? { occasion: data.occasion } : {}),
      ...(data.outfitId !== undefined ? { outfitId: data.outfitId } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
    },
  });
  return { entry: { id: entry.id, date: data.date, occasion: entry.occasion, outfitId: entry.outfitId } };
});
