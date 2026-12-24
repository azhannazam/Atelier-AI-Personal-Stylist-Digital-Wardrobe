import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { aiStatus } from "@/lib/services/ollama";
import { generateForUser, weatherForUser } from "@/lib/stylist";
import { getOccasion } from "@/lib/fashion/styles";
import { dateString } from "@/lib/validation";
import { serializeOutfit, startOfDayUTC } from "@/lib/wardrobe";

/**
 * Today's Outfit: weather (with permission or saved city), today's planned occasion,
 * the planned outfit if any, and fresh recommendations that avoid recent repeats.
 */
export const GET = route(async (req) => {
  const user = await requireApiUser();
  const sp = req.nextUrl.searchParams;
  const lat = sp.get("lat"), lon = sp.get("lon");
  const dateParam = sp.get("date"); // client's local date (YYYY-MM-DD)
  const day = dateParam && dateString.safeParse(dateParam).success ? new Date(`${dateParam}T00:00:00Z`) : startOfDayUTC(new Date());
  const [weather, profile, plan, wornToday] = await Promise.all([
    weatherForUser(user.id, lat ? Number(lat) : null, lon ? Number(lon) : null),
    db.userProfile.findUnique({ where: { userId: user.id } }),
    db.weeklyPlanEntry.findUnique({ where: { userId_date: { userId: user.id, date: day } }, include: { outfit: { include: { items: { include: { item: true }, orderBy: { position: "asc" } } } } } }),
    db.outfitHistory.findFirst({ where: { userId: user.id, wornOn: day }, orderBy: { createdAt: "desc" }, include: { outfit: { include: { items: { include: { item: true }, orderBy: { position: "asc" } } } } } }),
  ]);
  const occasionKey = sp.get("occasion") ?? plan?.occasion ?? profile?.defaultOccasion ?? "casual-day";
  const occasion = getOccasion(occasionKey) ? occasionKey : "casual-day";
  const gen = await generateForUser(user.id, { occasion, weather, count: 3, styles: profile?.styles?.slice(0, 2) ?? [] });
  return {
    date: day.toISOString().slice(0, 10),
    weather,
    occasion,
    planned: plan?.outfit ? serializeOutfit(plan.outfit) : null,
    wornTodayOutfitId: wornToday?.outfitId ?? null,
    worn: wornToday?.outfit ? serializeOutfit(wornToday.outfit) : null,
    ...gen,
    ai: await aiStatus(),
  };
});
