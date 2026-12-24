/**
 * Differentiator C — Smart Wardrobe Shopping ("Buy smarter, not more").
 *
 * Recommendations are computed, not invented: each candidate essential (an "archetype")
 * is added hypothetically to the user's real wardrobe and we count how many NEW good
 * outfits it unlocks. We never fabricate prices, stock or product URLs — retailer links
 * are search-result pages, with an honest verification flag.
 */
import { colorDistance, getColor } from "./colors";
import { scoreOutfit } from "./compatibility";
import { enumerateCores, GOOD_OUTFIT_THRESHOLD } from "./intelligence";
import { getSubcategory, roleForCategory, type CategoryId } from "./taxonomy";
import type { EngineItem, OutfitPiece, StyleContext } from "./types";

export interface Archetype {
  key: string;
  name: string;
  category: CategoryId;
  subcategory: string;
  color: string;
  pattern?: string;
  material?: string;
  fit?: string;
  styles: string[];
  searchQuery: string;
}

export const ARCHETYPES: Archetype[] = [
  { key: "oxford-white", name: "White Oxford shirt", category: "tops", subcategory: "oxford-shirt", color: "white", material: "cotton", fit: "regular", styles: ["old-money", "smart-casual", "business-casual", "preppy", "minimalist"], searchQuery: "white oxford shirt" },
  { key: "oxford-lightblue", name: "Light blue Oxford shirt", category: "tops", subcategory: "oxford-shirt", color: "light-blue", material: "cotton", fit: "regular", styles: ["old-money", "smart-casual", "business-casual", "preppy"], searchQuery: "light blue oxford shirt" },
  { key: "knitpolo-navy", name: "Navy knitted polo", category: "tops", subcategory: "knit-polo", color: "navy", material: "knit", fit: "regular", styles: ["old-money", "quiet-luxury", "smart-casual"], searchQuery: "navy knit polo" },
  { key: "tee-white", name: "White crew-neck T-shirt", category: "tops", subcategory: "t-shirt", color: "white", material: "cotton", fit: "regular", styles: ["minimalist", "casual", "korean", "normcore"], searchQuery: "white t-shirt" },
  { key: "tee-beige-oversized", name: "Beige oversized T-shirt", category: "tops", subcategory: "t-shirt", color: "beige", material: "cotton", fit: "oversized", styles: ["streetwear", "korean", "japanese-minimalist", "casual"], searchQuery: "beige oversized t-shirt" },
  { key: "tee-black", name: "Black crew-neck T-shirt", category: "tops", subcategory: "t-shirt", color: "black", material: "cotton", fit: "regular", styles: ["minimalist", "streetwear", "techwear"], searchQuery: "black t-shirt" },
  { key: "sweater-grey", name: "Grey crew-neck sweater", category: "tops", subcategory: "sweater", color: "grey", material: "knit", fit: "regular", styles: ["minimalist", "smart-casual", "preppy", "quiet-luxury"], searchQuery: "grey crew neck sweater" },
  { key: "linen-shirt-cream", name: "Cream linen shirt", category: "tops", subcategory: "linen-shirt", color: "cream", material: "linen", fit: "relaxed", styles: ["old-money", "japanese-minimalist", "quiet-luxury", "smart-casual"], searchQuery: "linen shirt" },
  { key: "chinos-beige", name: "Beige chinos", category: "bottoms", subcategory: "chinos", color: "beige", material: "cotton", fit: "slim", styles: ["old-money", "smart-casual", "preppy"], searchQuery: "beige chinos" },
  { key: "chinos-navy", name: "Navy chinos", category: "bottoms", subcategory: "chinos", color: "navy", material: "cotton", fit: "slim", styles: ["smart-casual", "preppy", "business-casual"], searchQuery: "navy chinos" },
  { key: "jeans-indigo", name: "Dark indigo straight jeans", category: "bottoms", subcategory: "jeans", color: "denim", material: "denim", fit: "regular", styles: ["casual", "smart-casual", "minimalist", "normcore"], searchQuery: "dark indigo straight jeans" },
  { key: "trousers-charcoal", name: "Charcoal tailored trousers", category: "bottoms", subcategory: "trousers", color: "charcoal", material: "wool", fit: "tailored", styles: ["business-casual", "formal", "minimalist", "quiet-luxury"], searchQuery: "charcoal trousers" },
  { key: "trousers-wide-cream", name: "Cream wide-leg trousers", category: "bottoms", subcategory: "trousers", color: "cream", material: "cotton", fit: "wide", styles: ["korean", "japanese-minimalist", "quiet-luxury"], searchQuery: "wide leg trousers" },
  { key: "overshirt-beige", name: "Beige overshirt", category: "outerwear", subcategory: "overshirt", color: "beige", material: "cotton", fit: "relaxed", styles: ["smart-casual", "japanese-minimalist", "casual", "korean"], searchQuery: "beige overshirt" },
  { key: "blazer-navy", name: "Navy unstructured blazer", category: "outerwear", subcategory: "blazer", color: "navy", material: "wool", fit: "tailored", styles: ["old-money", "business-casual", "smart-casual"], searchQuery: "navy blazer" },
  { key: "cardigan-navy", name: "Navy cardigan", category: "outerwear", subcategory: "cardigan", color: "navy", material: "knit", fit: "regular", styles: ["preppy", "old-money", "korean"], searchQuery: "navy cardigan" },
  { key: "denimjacket-light", name: "Classic denim jacket", category: "outerwear", subcategory: "denim-jacket", color: "denim", material: "denim", fit: "regular", styles: ["casual", "vintage", "streetwear"], searchQuery: "denim jacket" },
  { key: "windbreaker-black", name: "Black lightweight shell jacket", category: "outerwear", subcategory: "windbreaker", color: "black", material: "nylon", fit: "regular", styles: ["techwear", "gorpcore", "sporty"], searchQuery: "lightweight jacket" },
  { key: "sneakers-white", name: "Minimalist white sneakers", category: "shoes", subcategory: "sneakers", color: "white", material: "leather", styles: ["minimalist", "smart-casual", "casual", "korean", "streetwear"], searchQuery: "white sneakers" },
  { key: "loafers-brown", name: "Brown leather loafers", category: "shoes", subcategory: "loafers", color: "brown", material: "leather", styles: ["old-money", "smart-casual", "quiet-luxury", "preppy"], searchQuery: "brown loafers" },
  { key: "loafers-black", name: "Black leather loafers", category: "shoes", subcategory: "loafers", color: "black", material: "leather", styles: ["business-casual", "minimalist", "old-money"], searchQuery: "black loafers" },
  { key: "chelsea-black", name: "Black Chelsea boots", category: "shoes", subcategory: "chelsea-boots", color: "black", material: "leather", styles: ["minimalist", "smart-casual", "korean"], searchQuery: "chelsea boots" },
  { key: "belt-brown", name: "Brown leather belt", category: "accessories", subcategory: "belt", color: "brown", material: "leather", styles: ["old-money", "smart-casual", "preppy"], searchQuery: "brown leather belt" },
  { key: "belt-black", name: "Black leather belt", category: "accessories", subcategory: "belt", color: "black", material: "leather", styles: ["business-casual", "minimalist", "formal"], searchQuery: "black leather belt" },
  { key: "watch-minimal", name: "Minimalist watch (silver)", category: "accessories", subcategory: "watch", color: "silver", material: "metal", styles: ["minimalist", "old-money", "business-casual", "smart-casual"], searchQuery: "minimalist watch" },
  { key: "tote-canvas", name: "Canvas tote bag", category: "bags", subcategory: "tote", color: "cream", material: "canvas", styles: ["japanese-minimalist", "korean", "minimalist", "casual"], searchQuery: "canvas tote bag" },
  { key: "cap-navy", name: "Navy baseball cap", category: "headwear", subcategory: "cap", color: "navy", material: "cotton", styles: ["casual", "streetwear", "sporty", "normcore"], searchQuery: "navy cap" },
];

export type RetailerKind = "high-street" | "sportswear" | "accessories" | "headwear" | "local-label" | "multi-brand";

export interface Retailer {
  key: string;
  name: string;
  /** retailer homepage (tracking parameters removed) */
  homeUrl: string;
  searchUrl: (q: string) => string;
  /** whether the search URL pattern was confirmed to load results */
  verified: "verified" | "partly-verified" | "unverified";
  verifiedOn?: string;
  /** general positioning of the retailer — NOT a product price. "unrated" when we can't say honestly. */
  priceTier: "budget" | "mid" | "premium" | "unrated";
  kind: RetailerKind;
  /** wardrobe categories the retailer is a sensible place to look for */
  categories: string[];
  note?: string;
}

const enc = (q: string) => encodeURIComponent(q);
const ALL = ["tops", "bottoms", "outerwear", "shoes", "accessories", "headwear", "eyewear", "bags"];
const APPAREL = ["tops", "bottoms", "outerwear", "headwear", "bags"];
const BLOCKED = "Search link uses the store's standard search path; the site blocked our automated check, so it isn't confirmed. The homepage link always works.";
const shopify = (host: string) => (q: string) => `https://${host}/search?q=${enc(q)}`;

/**
 * Malaysian retailers (list supplied by the product owner). Search URL patterns were checked on
 * 2026-12-24 with a plain HTTP request: "verified" = results page loaded for the query;
 * "partly-verified" = the page loaded but results render client-side; "unverified" = blocked or
 * unreachable. See docs/AI_ARCHITECTURE.md §Shopping. We never show prices or stock.
 */
export const RETAILERS: Retailer[] = [
  { key: "uniqlo", name: "UNIQLO Malaysia", homeUrl: "https://www.uniqlo.com/my/en/", searchUrl: (q) => `https://www.uniqlo.com/my/en/search?q=${enc(q)}`, verified: "unverified", priceTier: "budget", kind: "high-street", categories: ["tops", "bottoms", "outerwear", "accessories", "headwear", "bags"], note: BLOCKED },
  { key: "hm", name: "H&M Malaysia", homeUrl: "https://www2.hm.com/en_my/index.html", searchUrl: (q) => `https://www2.hm.com/en_my/search-results.html?q=${enc(q)}`, verified: "unverified", priceTier: "budget", kind: "high-street", categories: ALL, note: BLOCKED },
  { key: "zara", name: "ZARA Malaysia", homeUrl: "https://www.zara.com/my/", searchUrl: (q) => `https://www.zara.com/my/en/search?searchTerm=${enc(q)}`, verified: "partly-verified", verifiedOn: "2026-12-24", priceTier: "mid", kind: "high-street", categories: ALL, note: "Search page loads; results appear in your browser." },
  { key: "padini", name: "Padini", homeUrl: "https://www.padini.com/home", searchUrl: (q) => `https://www.padini.com/catalogsearch/result/?q=${enc(q)}`, verified: "verified", verifiedOn: "2026-12-24", priceTier: "budget", kind: "high-street", categories: ALL },
  { key: "cottonon", name: "Cotton On Malaysia", homeUrl: "https://cottonon.com/MY/", searchUrl: (q) => `https://cottonon.com/MY/search/?q=${enc(q)}`, verified: "verified", verifiedOn: "2026-12-24", priceTier: "budget", kind: "high-street", categories: ALL },
  { key: "mns", name: "Marks & Spencer Malaysia", homeUrl: "https://www.marksandspencer.com/my/", searchUrl: (q) => `https://www.marksandspencer.my/en/my/search?q=${enc(q)}`, verified: "partly-verified", verifiedOn: "2026-12-24", priceTier: "mid", kind: "high-street", categories: ["tops", "bottoms", "outerwear", "shoes", "accessories"], note: "M&S Malaysia redirects to marksandspencer.my; search page loads, results appear in your browser." },
  { key: "nike", name: "Nike Malaysia", homeUrl: "https://www.nike.com/my/", searchUrl: (q) => `https://www.nike.com/my/w?q=${enc(q)}`, verified: "verified", verifiedOn: "2026-12-24", priceTier: "mid", kind: "sportswear", categories: ["tops", "bottoms", "outerwear", "shoes", "headwear", "bags"] },
  { key: "adidas", name: "adidas Malaysia", homeUrl: "https://www.adidas.com.my/", searchUrl: (q) => `https://www.adidas.com.my/search?q=${enc(q)}`, verified: "unverified", priceTier: "mid", kind: "sportswear", categories: ["tops", "bottoms", "outerwear", "shoes", "headwear", "bags"], note: BLOCKED },
  { key: "puma", name: "PUMA Malaysia", homeUrl: "https://www.puma.com/my/en", searchUrl: (q) => `https://my.puma.com/my/en/search?q=${enc(q)}`, verified: "verified", verifiedOn: "2026-12-24", priceTier: "mid", kind: "sportswear", categories: ["tops", "bottoms", "outerwear", "shoes", "headwear", "bags"], note: "Common searches may jump straight to a matching category page." },
  { key: "charleskeith", name: "CHARLES & KEITH Malaysia", homeUrl: "https://www.charleskeith.com/my", searchUrl: (q) => `https://www.charleskeith.com/my/search?q=${enc(q)}`, verified: "verified", verifiedOn: "2026-12-24", priceTier: "mid", kind: "accessories", categories: ["shoes", "bags", "accessories", "eyewear"] },
  { key: "svg", name: "SVG Worldwide", homeUrl: "https://savageworldwide.com.my/", searchUrl: shopify("savageworldwide.com.my"), verified: "unverified", priceTier: "unrated", kind: "local-label", categories: APPAREL, note: BLOCKED },
  { key: "opt", name: "OPT (One Plus Two)", homeUrl: "https://oneplustwo.my/", searchUrl: shopify("oneplustwo.my"), verified: "unverified", priceTier: "unrated", kind: "local-label", categories: APPAREL, note: BLOCKED },
  { key: "againstlab", name: "AGAINST LAB", homeUrl: "https://againstlab.com/", searchUrl: shopify("againstlab.com"), verified: "unverified", priceTier: "unrated", kind: "local-label", categories: APPAREL, note: BLOCKED },
  { key: "pestlemortar", name: "Pestle & Mortar Clothing", homeUrl: "https://www.pestlemortarclothing.com/", searchUrl: shopify("www.pestlemortarclothing.com"), verified: "unverified", priceTier: "unrated", kind: "local-label", categories: APPAREL, note: BLOCKED },
  { key: "futuremade", name: "Futuremade Studio", homeUrl: "https://futuremadestudio.com/", searchUrl: shopify("futuremadestudio.com"), verified: "unverified", priceTier: "unrated", kind: "local-label", categories: APPAREL, note: BLOCKED },
  { key: "tntco", name: "TNTCO", homeUrl: "https://tntco.co/", searchUrl: shopify("tntco.co"), verified: "unverified", priceTier: "unrated", kind: "local-label", categories: APPAREL, note: BLOCKED },
  { key: "aegis601", name: "AEGIS 601", homeUrl: "https://aegis-601.com/", searchUrl: shopify("aegis-601.com"), verified: "unverified", priceTier: "unrated", kind: "local-label", categories: APPAREL, note: "The site didn't respond to our automated check on 2026-12-24; the search link isn't confirmed." },
  { key: "hdpc", name: "HDPC (Hundred Percent)", homeUrl: "https://hundredpercent.com.my/collections/local-brands", searchUrl: shopify("hundredpercent.com.my"), verified: "unverified", priceTier: "unrated", kind: "multi-brand", categories: ALL, note: `Multi-brand store for Malaysian labels. ${BLOCKED}` },
  { key: "capcity", name: "The Cap City", homeUrl: "https://thecapcity.com/", searchUrl: shopify("thecapcity.com"), verified: "unverified", priceTier: "unrated", kind: "headwear", categories: ["headwear"], note: BLOCKED },
];

const VERIFY_RANK = { verified: 0, "partly-verified": 1, unverified: 2 } as const;

/** Modest / Malaysian garments: sportswear, cap and streetwear stores don't carry them, so only general stores are suggested. */
const MODEST_SUBCATEGORIES = new Set(["hijab", "abaya", "baju-kurung", "baju-melayu"]);
const MODEST_KINDS = new Set<RetailerKind>(["high-street", "multi-brand"]);

/** Item types a sportswear store actually sells; tailored and leather pieces go to general or specialist stores. */
const SPORTY_SUBCATEGORIES = new Set(["t-shirt", "graphic-tee", "tank-top", "polo", "sweatshirt", "hoodie", "joggers", "shorts", "cargo-pants", "windbreaker", "jacket", "puffer", "bomber", "sneakers", "running-shoes", "sandals", "cap", "beanie", "bucket-hat", "backpack", "crossbody", "tote", "sunglasses"]);
/** Specialist stores rank above generalists for their own categories (e.g. CHARLES & KEITH for loafers). */
const SPECIALIST: Partial<Record<RetailerKind, string[]>> = { accessories: ["shoes", "bags", "accessories", "eyewear"], headwear: ["headwear"] };

export function retailerLinks(query: string, opts: { tiers?: string[]; retailers?: string[]; category?: string; kinds?: string[]; subcategory?: string | null; preferTiers?: string[] } = {}) {
  const modest = !!opts.subcategory && MODEST_SUBCATEGORIES.has(opts.subcategory);
  const rank = (r: Retailer) => VERIFY_RANK[r.verified] * 4
    - (opts.category && SPECIALIST[r.kind]?.includes(opts.category) ? 2 : 0)
    - (opts.preferTiers?.includes(r.priceTier) ? 1 : 0);
  return RETAILERS
    .filter((r) => !opts.category || r.categories.includes(opts.category) || (modest && MODEST_KINDS.has(r.kind) && r.categories.includes("tops")))
    .filter((r) => !modest || MODEST_KINDS.has(r.kind))
    .filter((r) => !opts.tiers?.length || opts.tiers.includes(r.priceTier))
    .filter((r) => !opts.retailers?.length || opts.retailers.includes(r.key))
    .filter((r) => !opts.kinds?.length || opts.kinds.includes(r.kind))
    .filter((r) => r.kind !== "sportswear" || !opts.subcategory || SPORTY_SUBCATEGORIES.has(opts.subcategory))
    .sort((a, b) => rank(a) - rank(b))
    .map((r) => ({ key: r.key, name: r.name, url: r.searchUrl(query), homeUrl: r.homeUrl, verified: r.verified, verifiedOn: r.verifiedOn, priceTier: r.priceTier, kind: r.kind, note: r.note }));
}

export function archetypeToItem(a: Archetype): EngineItem {
  const sub = getSubcategory(a.subcategory);
  const color = getColor(a.color);
  return {
    id: `archetype:${a.key}`,
    name: a.name,
    category: a.category,
    subcategory: a.subcategory,
    primaryColor: a.color,
    primaryHex: color?.hex ?? "#888888",
    secondaryColors: [],
    pattern: a.pattern ?? "plain",
    material: a.material ?? null,
    fit: a.fit ?? null,
    styles: a.styles,
    seasons: ["spring", "summer", "autumn", "winter"],
    formality: sub?.formality ?? 2,
    warmth: sub?.warmth ?? 2,
    wearCount: 0,
    virtual: true,
  };
}

/** True if the user already owns something nearly identical. */
export function ownsSimilar(items: EngineItem[], a: Archetype): EngineItem | undefined {
  const hex = getColor(a.color)?.hex ?? "#888888";
  const group = getSubcategory(a.subcategory)?.group;
  return items.find((i) => {
    const sameKind = i.subcategory === a.subcategory || (group && getSubcategory(i.subcategory)?.group === group && i.category === a.category);
    return sameKind && (i.primaryColor === a.color || colorDistance(i.primaryHex, hex) < 12);
  });
}

export interface ShoppingSuggestion {
  archetype: Archetype;
  unlockCount: number;
  improvedCount: number;
  complements: { id: string; name: string; count: number }[];
  reason: string;
  score: number;
  links: ReturnType<typeof retailerLinks>;
}

export interface ShoppingFilters {
  category?: string;
  color?: string;
  style?: string;
  tiers?: string[];
  retailers?: string[];
  kinds?: string[];
  /** Price tiers to list first (from the profile budget); never hides a store. */
  preferTiers?: string[];
}

export function recommendPurchases(items: EngineItem[], ctx: StyleContext = {}, filters: ShoppingFilters = {}, limit = 8): ShoppingSuggestion[] {
  const baselineCombos = enumerateCores(items, ctx);
  const baselineGood = baselineCombos.filter((c) => c.score >= GOOD_OUTFIT_THRESHOLD);
  const bestGood = baselineGood.slice().sort((a, b) => b.score - a.score).slice(0, 200);
  const byId = new Map(items.map((i) => [i.id, i]));
  const counts = (cat: string) => items.filter((i) => i.category === cat).length;
  const profileStyles = new Set(ctx.profileStyles ?? []);

  const out: ShoppingSuggestion[] = [];
  for (const a of ARCHETYPES) {
    if (filters.category && a.category !== filters.category) continue;
    if (filters.color && a.color !== filters.color) continue;
    if (filters.style && !a.styles.includes(filters.style)) continue;
    if (ownsSimilar(items, a)) continue;
    if (ctx.dislikedColors?.includes(a.color)) continue;

    const virtual = archetypeToItem(a);
    const role = roleForCategory(a.category);
    const complementCount = new Map<string, number>();
    let unlock = 0, improved = 0;

    if (["tops", "bottoms", "shoes"].includes(a.category)) {
      const combos = enumerateCores([...items, virtual], ctx).filter((c) => c.ids.includes(virtual.id) && c.score >= GOOD_OUTFIT_THRESHOLD);
      unlock = combos.length;
      for (const c of combos) for (const id of c.ids) if (id !== virtual.id) complementCount.set(id, (complementCount.get(id) ?? 0) + 1);
    } else {
      for (const c of bestGood) {
        const pieces: OutfitPiece[] = c.ids.map((id) => ({ item: byId.get(id)!, role: roleForCategory(byId.get(id)!.category) }));
        const sc = scoreOutfit([...pieces, { item: virtual, role }], ctx).total;
        if (sc >= c.score + 1.5) {
          improved++;
          for (const id of c.ids) complementCount.set(id, (complementCount.get(id) ?? 0) + 1);
        }
      }
    }
    if (unlock === 0 && improved === 0) continue;

    const complements = [...complementCount.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4)
      .map(([id, count]) => ({ id, name: byId.get(id)?.name ?? id, count }));
    const styleBoost = a.styles.some((s) => profileStyles.has(s)) ? 1.35 : 1;
    const scarcity = counts(a.category) <= 1 ? 1.3 : counts(a.category) <= 3 ? 1.1 : 0.9;
    const score = (unlock + improved * 0.35) * styleBoost * scarcity;
    const links = retailerLinks(a.searchQuery, { ...filters, category: a.category, subcategory: a.subcategory });
    // With a store filter on, a piece none of the selected stores sells is left out rather than shown with no links.
    if (!links.length && (filters.retailers?.length || filters.kinds?.length || filters.tiers?.length)) continue;
    out.push({ archetype: a, unlockCount: unlock, improvedCount: improved, complements, reason: buildReason(a, items, unlock, improved, complements), score, links });
  }

  // Diversity: at most two suggestions per category
  out.sort((x, y) => y.score - x.score);
  const perCat = new Map<string, number>();
  const result: ShoppingSuggestion[] = [];
  for (const s of out) {
    const n = perCat.get(s.archetype.category) ?? 0;
    if (n >= 2) continue;
    perCat.set(s.archetype.category, n + 1);
    result.push(s);
    if (result.length >= limit) break;
  }
  return result;
}

const PLURAL_GARMENTS = /(loafers|chinos|jeans|boots|trousers|sneakers|shorts|pants|joggers|sunglasses)$/i;
const CATEGORY_NOUN: Record<string, [string, string]> = {
  tops: ["top", "tops"], bottoms: ["bottom", "bottoms"], shoes: ["pair of shoes", "pairs of shoes"], outerwear: ["outer layer", "outer layers"],
  accessories: ["accessory", "accessories"], bags: ["bag", "bags"], headwear: ["hat or cap", "hats or caps"], eyewear: ["pair of glasses", "pairs of glasses"],
};

export function withArticle(name: string) {
  // Lower-case only the leading word, so proper nouns keep their capitals ("black Chelsea boots", "a white Oxford shirt").
  const n = name.charAt(0).toLowerCase() + name.slice(1);
  if (PLURAL_GARMENTS.test(n.toLowerCase())) return n;
  return (/^[aeiou]/.test(n) ? "an " : "a ") + n;
}

function buildReason(a: Archetype, items: EngineItem[], unlock: number, improved: number, complements: { name: string }[]): string {
  const catCount = items.filter((i) => i.category === a.category).length;
  const names = complements.slice(0, 3).map((c) => c.name.toLowerCase());
  const pairs = names.length ? ` It pairs especially well with your ${names.join(", ")}.` : "";
  if (unlock > 0) {
    const [one, many] = CATEGORY_NOUN[a.category] ?? [a.category, a.category];
    const scarcity = catCount === 0 ? `You don't own any ${many} yet. ` : catCount <= 2 ? `You only have ${catCount} ${catCount === 1 ? one : many}. ` : "";
    return `${scarcity}Adding ${withArticle(a.name)} would unlock ${unlock} new well-matched outfit${unlock === 1 ? "" : "s"} with clothes you already own.${pairs}`;
  }
  const lead = withArticle(a.name);
  return `${lead.charAt(0).toUpperCase() + lead.slice(1)} would finish ${improved} of your best outfits — a small addition that makes them look more complete.${pairs}`;
}
