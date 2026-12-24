import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest } from "@/lib/errors";
import { forecastForUser, generateForUser } from "@/lib/stylist";
import { planGenerateSchema } from "@/lib/validation";
import { parseDate } from "@/lib/wardrobe";

/** Generate an outfit for one planner day, avoiding items planned/worn on nearby days. */
export const POST = route(async (req) => {
  const user = await requireApiUser();
  const { date, occasion, style, weather: explicit, lat, lon } = planGenerateSchema.parse(await readJson(req));
  const day = parseDate(date);
  const existing = await db.weeklyPlanEntry.findUnique({ where: { userId_date: { userId: user.id, date: day } }, include: { outfit: true } });
  const weather = explicit !== undefined ? explicit : (await forecastForUser(user.id, lat, lon))[date] ?? null;
  const occ = occasion ?? existing?.occasion ?? "casual-day";
  const gen = await generateForUser(user.id, {
    occasion: occ,
    styles: style ? [style] : [],
    weather: weather ?? null,
    aroundDate: day,
    count: 1,
    excludeSignatures: existing?.outfit ? [existing.outfit.signature] : [],
    source: "engine:planner",
  });
  const outfit = gen.outfits[0];
  if (!outfit) throw badRequest(gen.readiness.ready ? "Couldn't find a new combination — try another occasion or add more items." : `Add ${gen.readiness.missing.join(" and ")} to your wardrobe first.`);
  await db.weeklyPlanEntry.upsert({
    where: { userId_date: { userId: user.id, date: day } },
    create: { userId: user.id, date: day, occasion: occ, outfitId: outfit.id },
    update: { occasion: occ, outfitId: outfit.id, worn: false },
  });
  return { date, occasion: occ, outfit };
});
