import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { badRequest } from "@/lib/errors";
import { DEFAULT_WEEK_OCCASIONS } from "@/lib/fashion/styles";
import { forecastForUser, generateForUser } from "@/lib/stylist";
import { weekGenerateSchema } from "@/lib/validation";
import { formatDate, parseDate } from "@/lib/wardrobe";

/**
 * Generate a whole week in one action. Days are generated in order so each day's
 * repetition check sees the outfits already planned for earlier days.
 */
export const POST = route(async (req) => {
  const user = await requireApiUser();
  const { weekStart, overwrite, plan, lat, lon } = weekGenerateSchema.parse(await readJson(req));
  // Snap to the Monday of that week so weekday presets line up.
  const given = parseDate(weekStart);
  const start = new Date(given.getTime() - ((given.getUTCDay() + 6) % 7) * 86400_000);
  const forecast = await forecastForUser(user.id, lat, lon);
  const results: { date: string; occasion: string; outfitId: string | null; skipped?: boolean }[] = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(start.getTime() + i * 86400_000);
    const existing = await db.weeklyPlanEntry.findUnique({ where: { userId_date: { userId: user.id, date: day } } });
    // Worn days are history — never replaced, even with overwrite.
    const wornThatDay = existing?.outfitId ? await db.outfitHistory.findFirst({ where: { userId: user.id, wornOn: day }, select: { id: true } }) : null;
    if (existing?.outfitId && (!overwrite || existing.worn || wornThatDay)) {
      results.push({ date: formatDate(day), occasion: existing.occasion, outfitId: existing.outfitId, skipped: true });
      continue;
    }
    const preset = plan?.[i] ?? DEFAULT_WEEK_OCCASIONS[i];
    const occasion = existing?.occasion && !plan ? existing.occasion : preset.occasion;
    const gen = await generateForUser(user.id, { occasion, styles: preset.style ? [preset.style] : [], weather: forecast[formatDate(day)] ?? null, aroundDate: day, count: 1, source: "engine:planner" });
    if (!gen.readiness.ready) throw badRequest(`Add ${gen.readiness.missing.join(" and ")} to your wardrobe first.`);
    const outfit = gen.outfits[0];
    await db.weeklyPlanEntry.upsert({
      where: { userId_date: { userId: user.id, date: day } },
      create: { userId: user.id, date: day, occasion, outfitId: outfit?.id ?? null },
      update: { occasion, outfitId: outfit?.id ?? null, worn: false },
    });
    results.push({ date: formatDate(day), occasion, outfitId: outfit?.id ?? null });
  }
  const distinct = new Set(results.map((r) => r.outfitId).filter(Boolean)).size;
  return { days: results, distinctOutfits: distinct };
});
