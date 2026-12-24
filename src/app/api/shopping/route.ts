import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { illustrationUrl } from "@/lib/fashion/illustration";
import { getColor } from "@/lib/fashion/colors";
import { badRequest } from "@/lib/errors";
import { recommendPurchases, RETAILERS } from "@/lib/fashion/shopping";
import { itemImage, loadStyleContext, loadWardrobe } from "@/lib/wardrobe";

/**
 * Smart Wardrobe Shopping (differentiator C). Every suggestion is computed from the
 * user's wardrobe. No prices or stock are shown because they cannot be verified for free;
 * links go to retailer search pages with an honest verification status.
 */
export const GET = route(async (req) => {
  const user = await requireApiUser();
  const sp = req.nextUrl.searchParams;
  const pick = (name: string, allowed: Set<string>) => {
    const v = sp.get(name);
    if (!v) return undefined;
    if (!allowed.has(v)) throw badRequest(`Unknown ${name} filter "${v.slice(0, 40)}".`);
    return [v];
  };
  const filtersBase = {
    category: sp.get("category") || undefined,
    color: sp.get("color") || undefined,
    style: sp.get("style") || undefined,
    tiers: pick("tier", new Set(RETAILERS.map((r) => r.priceTier))),
    retailers: pick("retailer", new Set(RETAILERS.map((r) => r.key))),
    kinds: pick("kind", new Set(RETAILERS.map((r) => r.kind))),
  };
  const [{ rows, items }, ctx, profile, statuses] = await Promise.all([
    loadWardrobe(user.id),
    loadStyleContext(user.id),
    db.userProfile.findUnique({ where: { userId: user.id }, select: { budgetMin: true, budgetMax: true, currency: true, preferredBrands: true } }),
    db.shoppingRecommendation.findMany({ where: { userId: user.id } }),
  ]);
  const statusByKey = new Map(statuses.map((s) => [s.archetypeKey, s.status]));
  const showHidden = sp.get("showDismissed") === "1";
  // A tight budget lists budget-priced stores first (prices themselves are never shown or guessed).
  const max = profile?.budgetMax ?? null;
  const filters = { ...filtersBase, preferTiers: max !== null && max <= 150 && (profile?.currency ?? "MYR") === "MYR" ? ["budget"] : undefined };
  const recs = recommendPurchases(items, { ...ctx, recentItemDays: {}, recentSignatures: [] }, filters, 12)
    .filter((r) => showHidden || !["dismissed", "purchased"].includes(statusByKey.get(r.archetype.key) ?? ""));

  // Persist the latest computed suggestions (ShoppingRecommendations table)
  await db.$transaction(recs.map((r) => db.shoppingRecommendation.upsert({
    where: { userId_archetypeKey: { userId: user.id, archetypeKey: r.archetype.key } },
    create: { userId: user.id, archetypeKey: r.archetype.key, name: r.archetype.name, categoryId: r.archetype.category, subcategory: r.archetype.subcategory, color: r.archetype.color, style: r.archetype.styles, reason: r.reason, complements: r.complements.map((c) => c.id), unlockCount: r.unlockCount },
    update: { reason: r.reason, complements: r.complements.map((c) => c.id), unlockCount: r.unlockCount },
  })));

  const media = new Map(rows.map((r) => [r.id, { name: r.name, ...itemImage(r) }]));
  // Retailers matching the user's preferred brands (from the profile) are listed first.
  const ALIASES: Record<string, string> = { ms: "mns", mands: "mns", marksandspencer: "mns", marksspencer: "mns", hm: "hm", hennesmauritz: "hm", ck: "charleskeith", charlesandkeith: "charleskeith", cottonon: "cottonon", savage: "svg", oneplustwo: "opt", hundredpercent: "hdpc", capcity: "capcity", pestleandmortar: "pestlemortar" };
  const norm = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
  const preferred = (profile?.preferredBrands ?? []).flatMap((b) => {
    const raw = b.toLowerCase().replace(/[^a-z0-9]/g, "");
    const n = norm(b);
    return [ALIASES[raw], ALIASES[n], n].filter((x): x is string => !!x && x.length >= 2);
  });
  const isPreferred = (name: string, key: string) => {
    const n = norm(name);
    return preferred.some((p) => p === key || n.includes(p));
  };
  const orderLinks = <T extends { name: string; key: string }>(links: T[]) =>
    preferred.length ? [...links.filter((l) => isPreferred(l.name, l.key)), ...links.filter((l) => !isPreferred(l.name, l.key))] : links;
  return {
    itemCount: items.length,
    budget: profile,
    budgetOrdering: filters.preferTiers ? "Your budget is under MYR 150 per item, so budget-priced stores are listed first." : null,
    priceNotice: "Prices and stock aren't shown: live product data from these retailers isn't available for free, and we won't guess. Each link opens the retailer's own search results so you can check current prices.",
    retailers: RETAILERS.map((r) => ({ key: r.key, name: r.name, homeUrl: r.homeUrl, verified: r.verified, priceTier: r.priceTier, kind: r.kind, categories: r.categories, note: r.note ?? null })),
    recommendations: recs.map((r) => ({
      key: r.archetype.key,
      name: r.archetype.name,
      category: r.archetype.category,
      subcategory: r.archetype.subcategory,
      color: r.archetype.color,
      colorLabel: getColor(r.archetype.color)?.label ?? r.archetype.color,
      styles: r.archetype.styles,
      reason: r.reason,
      unlockCount: r.unlockCount,
      improvedCount: r.improvedCount,
      complements: r.complements.map((c) => ({ id: c.id, count: c.count, ...(media.get(c.id) ?? { name: c.name }) })),
      illustrationUrl: illustrationUrl(r.archetype.subcategory, getColor(r.archetype.color)?.hex ?? "#888888"),
      links: orderLinks(r.links),
      status: statusByKey.get(r.archetype.key) ?? "suggested",
    })),
  };
});
