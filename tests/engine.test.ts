import { describe, expect, it } from "vitest";
import { STYLES } from "@/lib/fashion/styles";
import { analyseHarmony, deltaE2000, nearestNamedColor } from "@/lib/fashion/colors";
import { scoreOutfit } from "@/lib/fashion/compatibility";
import { generateOutfits, improveOutfit, replacementCandidates } from "@/lib/fashion/generator";
import { analyseWardrobe } from "@/lib/fashion/intelligence";
import { applyDeltas, feedbackDeltas, pairKey } from "@/lib/fashion/personalization";
import { recreateLook, type ReferenceAnalysis } from "@/lib/fashion/recreate";
import { sampleEngineItems } from "@/lib/fashion/sample-wardrobe";
import { recommendPurchases, retailerLinks, RETAILERS } from "@/lib/fashion/shopping";
import type { EngineItem, OutfitPiece } from "@/lib/fashion/types";
import { midSentence, resolveGarment, roleForCategory } from "@/lib/fashion/taxonomy";

const W = sampleEngineItems();
const byId = (id: string) => W.find((i) => i.id === id)!;
const pieces = (...ids: string[]): OutfitPiece[] => ids.map((id) => ({ item: byId(id), role: roleForCategory(byId(id).category) }));
const coreIds = (o: { pieces: OutfitPiece[] }) => o.pieces.map((p) => p.item.id);

describe("colour science", () => {
  it("computes CIEDE2000 against a published reference pair (Sharma et al.)", () => {
    expect(deltaE2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3);
    expect(deltaE2000([50, -1.3802, -84.2814], [50, 0, -82.7485])).toBeCloseTo(1.0, 3);
  });

  it("maps measured colours to the nearest fashion colour name", () => {
    expect(nearestNamedColor("#1E2945").name).toBe("navy");
    expect(nearestNamedColor("#F5F5F2").name).toBe("white");
    expect(nearestNamedColor("#D7C5A5").name).toBe("beige");
  });

  it("rates a neutral palette above a multi-accent clash", () => {
    const neutral = analyseHarmony([
      { name: "navy", hex: "#1F2A44", weight: 1 }, { name: "beige", hex: "#D8C7A8", weight: 1 }, { name: "white", hex: "#F7F7F5", weight: 0.6 },
    ]);
    const clash = analyseHarmony([
      { name: "red", hex: "#B8262E", weight: 1 }, { name: "green", hex: "#2F7A45", weight: 1 }, { name: "purple", hex: "#5B3A7A", weight: 1 }, { name: "yellow", hex: "#EED55B", weight: 0.6 },
    ]);
    expect(neutral.score).toBeGreaterThan(0.85);
    expect(clash.score).toBeLessThan(0.5);
    expect(clash.warnings.length).toBeGreaterThan(0);
  });
});

describe("compatibility engine", () => {
  it("prefers a coherent smart-casual outfit over a mismatched one", () => {
    const ctx = { occasion: "work-office", styles: ["smart-casual"] };
    const good = scoreOutfit(pieces("oxford-lightblue", "chinos-beige", "loafers-black", "belt-black"), ctx);
    const bad = scoreOutfit(pieces("hoodie-grey", "shorts-olive", "loafers-black"), ctx);
    expect(good.total).toBeGreaterThan(bad.total + 15);
    expect(good.reasons.length).toBeGreaterThan(0);
    expect(bad.warnings.join(" ")).toMatch(/appropriate|formality|shorts|formal/i);
  });

  it("penalises heavy knitwear in tropical heat", () => {
    const hot = { weather: { temperatureC: 32 } };
    const knit = scoreOutfit(pieces("knit-cream", "chinos-beige", "sneakers-white"), hot);
    const tee = scoreOutfit(pieces("tee-white", "chinos-beige", "sneakers-white"), hot);
    expect(tee.breakdown.weather).toBeGreaterThan(knit.breakdown.weather);
  });

  it("penalises an outfit worn recently", () => {
    const ids = ["tee-white", "jeans-indigo", "sneakers-white"];
    const fresh = scoreOutfit(pieces(...ids), {});
    const repeat = scoreOutfit(pieces(...ids), { recentSignatures: [[...ids].sort().join("+")] });
    expect(repeat.total).toBeLessThan(fresh.total);
  });
});

describe("outfit generator", () => {
  it("returns complete, distinct outfits built only from owned items", () => {
    const outfits = generateOutfits(W, { styles: ["smart-casual"] }, { count: 3 });
    expect(outfits).toHaveLength(3);
    const owned = new Set(W.map((i) => i.id));
    for (const o of outfits) {
      expect(o.pieces.some((p) => p.role === "top")).toBe(true);
      expect(o.pieces.some((p) => p.role === "bottom")).toBe(true);
      expect(o.pieces.some((p) => p.role === "shoes")).toBe(true);
      for (const id of coreIds(o)) expect(owned.has(id)).toBe(true);
      expect(o.score.total).toBeGreaterThan(55);
      expect(o.name.length).toBeGreaterThan(3);
    }
    expect(new Set(outfits.map((o) => o.signature)).size).toBe(3);
  });

  it("respects occasion constraints for the office", () => {
    const outfits = generateOutfits(W, { occasion: "work-office" }, { count: 3 });
    for (const o of outfits) {
      const subs = o.pieces.map((p) => p.item.subcategory);
      expect(subs).not.toContain("shorts");
      expect(subs).not.toContain("hoodie");
    }
  });

  it("dresses for the weather", () => {
    const hot = generateOutfits(W, { weather: { temperatureC: 33, weatherCode: 0, isDay: true } }, { count: 3 });
    for (const o of hot) expect(o.pieces.map((p) => p.item.subcategory)).not.toContain("sweater");
    const cold = generateOutfits(W, { weather: { temperatureC: 6 } }, { count: 2 });
    for (const o of cold) {
      const warmLayer = o.pieces.some((p) => p.role === "outerwear") || o.pieces.some((p) => p.item.warmth >= 4);
      expect(warmLayer).toBe(true);
    }
  });

  it("builds outfits around a must-include item", () => {
    const outfits = generateOutfits(W, {}, { count: 5, mustInclude: ["sneakers-white"] });
    expect(outfits.length).toBeGreaterThan(2);
    for (const o of outfits) expect(coreIds(o)).toContain("sneakers-white");
  });

  it("does not repeat excluded signatures (Generate Another)", () => {
    const first = generateOutfits(W, {}, { count: 3 });
    const next = generateOutfits(W, {}, { count: 3, excludeSignatures: first.map((o) => o.signature) });
    for (const o of next) expect(first.map((f) => f.signature)).not.toContain(o.signature);
  });

  it("Surprise Me is deterministic per seed and still well-scored", () => {
    const a = generateOutfits(W, {}, { count: 1, mode: "surprise", seed: 42 });
    const b = generateOutfits(W, {}, { count: 1, mode: "surprise", seed: 42 });
    expect(a[0].signature).toBe(b[0].signature);
    expect(a[0].score.total).toBeGreaterThan(55);
  });

  it("offers ranked replacements and can improve an outfit", () => {
    const current = ["hoodie-grey", "trousers-black", "loafers-black"].map(byId);
    const reps = replacementCandidates(W, current, "hoodie-grey", { styles: ["business-casual"] });
    expect(reps.length).toBeGreaterThan(0);
    expect(reps[0].delta).toBeGreaterThan(0);
    const improved = improveOutfit(W, current, { styles: ["business-casual"] });
    expect(improved.after).toBeGreaterThan(improved.before);
    expect(improved.changes.length).toBeGreaterThan(0);
  });

  it("returns nothing when the wardrobe cannot form an outfit", () => {
    expect(generateOutfits(W.filter((i) => i.category !== "bottoms"), {})).toHaveLength(0);
  });
});

describe("wardrobe intelligence", () => {
  it("counts combinations and ranks versatile items", () => {
    const r = analyseWardrobe(W);
    expect(r.totalCombos).toBe(6 * 4 * 2);
    expect(r.goodCombos).toBeGreaterThan(5);
    const sneakers = r.items.find((i) => i.id === "sneakers-white")!;
    const shorts = r.items.find((i) => i.id === "shorts-olive")!;
    expect(sneakers.goodCombos).toBeGreaterThan(shorts.goodCombos);
    expect(r.styleCoverage.length).toBe(STYLES.length);
  });

  it("detects missing categories and imbalance", () => {
    const onlyBottoms = W.filter((i) => i.category === "bottoms" || i.category === "shoes");
    const r = analyseWardrobe(onlyBottoms);
    expect(r.gaps.some((g) => g.kind === "missing-category" && g.message.includes("tops"))).toBe(true);
  });
});

describe("smart shopping", () => {
  it("recommends unowned items that unlock real combinations, without prices", () => {
    const recs = recommendPurchases(W, {});
    expect(recs.length).toBeGreaterThan(0);
    const keys = recs.map((r) => r.archetype.key);
    expect(keys).not.toContain("sneakers-white"); // already owned
    for (const r of recs) {
      expect(r.unlockCount + r.improvedCount).toBeGreaterThan(0);
      expect(r.reason.length).toBeGreaterThan(20);
      expect(r).not.toHaveProperty("price");
      for (const l of r.links) expect(l.url).toMatch(/^https:\/\//);
    }
  });

  it("lists the owner-supplied Malaysian retailers with clean, tracking-free links", () => {
    expect(RETAILERS).toHaveLength(19);
    for (const r of RETAILERS) {
      expect(r.homeUrl).toMatch(/^https:\/\//);
      expect(r.homeUrl).not.toMatch(/utm_|srsltid/);
      expect(r.searchUrl("white tee")).toContain("white%20tee");
      if (r.verified !== "verified") expect(r.note, r.key).toBeTruthy();
    }
  });

  it("only links retailers that carry the item's category, verified first", () => {
    const caps = retailerLinks("navy cap", { category: "headwear" });
    expect(caps.some((l) => l.key === "capcity")).toBe(true);
    const shoes = retailerLinks("white sneakers", { category: "shoes" });
    expect(shoes.some((l) => l.key === "capcity")).toBe(false);
    const ranks = shoes.map((l) => ({ verified: 0, "partly-verified": 1, unverified: 2 })[l.verified]);
    expect([...ranks].sort((x, y) => x - y)).toEqual(ranks);
  });

  it("marks unverified retailer links honestly", () => {
    expect(RETAILERS.find((r) => r.key === "padini")!.verified).toBe("verified");
    expect(RETAILERS.find((r) => r.key === "uniqlo")!.verified).toBe("unverified");
  });

  it("a wardrobe with few tops gets top recommendations that unlock many outfits", () => {
    const fewTops = W.filter((i) => i.category !== "tops" || i.id === "tee-white");
    const recs = recommendPurchases(fewTops, {}, { category: "tops" });
    expect(recs[0].archetype.category).toBe("tops");
    expect(recs[0].unlockCount).toBeGreaterThan(3);
  });
});

describe("recreate this look", () => {
  const oldMoney: ReferenceAnalysis = {
    aesthetic: "Old Money", styles: ["old-money"], source: "manual", formality: 3,
    palette: [{ name: "beige", hex: "#D8C7A8" }, { name: "white", hex: "#F7F7F5" }, { name: "brown", hex: "#6B4A33" }],
    stylingTechniques: ["tucked shirt"],
    items: [
      { category: "bottoms", subcategory: "trousers", color: "beige" },
      { category: "tops", subcategory: "oxford-shirt", color: "white" },
      { category: "accessories", subcategory: "belt", color: "brown" },
      { category: "shoes", subcategory: "loafers", color: "brown" },
      { category: "accessories", subcategory: "watch", color: "silver" },
    ],
  };

  it("matches reference pieces to the closest owned items and explains differences", () => {
    const r = recreateLook(W, oldMoney);
    const bottom = r.matches.find((m) => m.ref.category === "bottoms")!;
    expect(bottom.item?.id).toBe("chinos-beige");
    const shoes = r.matches.find((m) => m.ref.category === "shoes")!;
    expect(shoes.item?.id).toBe("loafers-black");
    expect(r.outfit).not.toBeNull();
    expect(r.differences.length).toBeGreaterThan(0);
    expect(r.overallSimilarity).toBeGreaterThan(40);
    expect(r.overallSimilarity).toBeLessThan(100);
    expect(r.disclaimer).toMatch(/not an exact copy/);
  });

  it("supports the 'only my wardrobe' and 'more casual' modifiers", () => {
    expect(recreateLook(W, oldMoney, {}, "only-owned").missing).toHaveLength(0);
    const casual = recreateLook(W, oldMoney, {}, "more-casual");
    expect(casual.differences.join(" ")).toMatch(/more casual/);
  });
});

describe("personalisation", () => {
  it("learns positive pair weights from likes and negative from dislikes", () => {
    const like = feedbackDeltas({ type: "like", itemIds: ["a", "b"], styles: ["minimalist"] });
    expect(like[pairKey("a", "b")]).toBeGreaterThan(0);
    const dislike = feedbackDeltas({ type: "dislike", itemIds: ["a", "b"] });
    expect(dislike[pairKey("a", "b")]).toBeLessThan(0);
    const clamped = applyDeltas({ [pairKey("a", "b")]: 4.9 }, { [pairKey("a", "b")]: 1 });
    expect(clamped[pairKey("a", "b")]).toBe(5);
  });

  it("learned preferences change outfit ranking", () => {
    const base = generateOutfits(W, {}, { count: 1 })[0];
    const target: EngineItem = byId("polo-navy");
    const prefs = { [`item:${target.id}`]: 5, [pairKey(target.id, "jeans-indigo")]: 5 };
    const personal = generateOutfits(W, { preferences: prefs }, { count: 1 })[0];
    expect(coreIds(personal)).toContain(target.id);
    expect(base).toBeDefined();
  });
});

describe("modest dressing", () => {
  const modestItems: EngineItem[] = [
    ...W,
    { ...W[0], id: "hijab-beige", name: "Beige hijab", category: "headwear", subcategory: "hijab", primaryColor: "beige", primaryHex: "#D8C3A5", formality: 3, warmth: 1, styles: ["modest"] },
  ];
  it("never suggests shorts or tank tops and adds a coordinated hijab", () => {
    const outs = generateOutfits(modestItems, { profileStyles: ["modest"] }, { count: 4 });
    expect(outs.length).toBeGreaterThan(0);
    for (const o of outs) {
      expect(o.pieces.some((p) => ["shorts", "tank-top", "tailored-shorts"].includes(p.item.subcategory))).toBe(false);
      expect(o.pieces.some((p) => p.item.subcategory === "hijab")).toBe(true);
    }
  });
  it("maps Malaysian garment words to the taxonomy", () => {
    expect(resolveGarment("headwear", "tudung bawal").id).toBe("hijab");
    expect(resolveGarment("tops", "baju kurung").id).toBe("baju-kurung");
  });
});

describe("QA phase 5–6 regressions", () => {
  it("only suggests sportswear stores for sporty item types", () => {
    const loafers = retailerLinks("brown loafers", { category: "shoes", subcategory: "loafers" }).map((l) => l.key);
    expect(loafers).not.toContain("nike");
    expect(loafers).not.toContain("puma");
    expect(loafers[0]).toBe("charleskeith"); // specialist ranks first among verified stores
    const sneakers = retailerLinks("white sneakers", { category: "shoes", subcategory: "sneakers" }).map((l) => l.key);
    expect(sneakers).toContain("nike");
  });

  it("sends hijab searches to general stores, never cap or sportswear stores", () => {
    const keys = retailerLinks("black hijab", { category: "headwear", subcategory: "hijab" }).map((l) => l.key);
    expect(keys.length).toBeGreaterThan(2);
    for (const bad of ["capcity", "nike", "adidas", "puma", "svg"]) expect(keys).not.toContain(bad);
  });

  it("drops suggestions none of the selected stores sells", () => {
    const recs = recommendPurchases(W, {}, { retailers: ["capcity"] }, 12);
    for (const r of recs) expect(r.links.length).toBeGreaterThan(0);
  });

  it("uses plural verbs for plural garments and never calls a different shape a close match", () => {
    const ref: ReferenceAnalysis = {
      aesthetic: "Test", styles: [], palette: [], silhouette: null, stylingTechniques: [], formality: 3, source: "manual",
      items: [{ category: "tops", subcategory: "abaya", color: "navy" }, { category: "shoes", subcategory: "loafers", color: "black" }],
    };
    const r = recreateLook(W, ref);
    const abaya = r.matches.find((m) => m.ref.subcategory === "abaya")!;
    expect(abaya.quality).not.toBe("close");
    const text = [...r.matches.map((m) => m.note), ...r.differences].join(" ");
    expect(text).not.toMatch(/(loafers|chinos|trousers|sneakers) is\b/i);
    for (const m of r.missing) expect(m.label).not.toContain("/");
  });
});

describe("QA phase 7 regressions", () => {
  it("never builds a recreated outfit with two bottoms or two tops", () => {
    const ref: ReferenceAnalysis = {
      aesthetic: "Test", styles: [], palette: [], silhouette: null, stylingTechniques: [], formality: 3, source: "manual",
      items: [
        { category: "bottoms", subcategory: "chinos", color: "beige" }, { category: "bottoms", subcategory: "jeans", color: "indigo" },
        { category: "tops", subcategory: "oxford-shirt", color: "light-blue" }, { category: "tops", subcategory: "t-shirt", color: "white" },
        { category: "shoes", subcategory: "loafers", color: "brown" },
      ],
    };
    const r = recreateLook(W, ref);
    const roles = r.outfit!.pieces.map((p) => p.role);
    expect(roles.filter((x) => x === "bottom")).toHaveLength(1);
    expect(roles.filter((x) => x === "top")).toHaveLength(1);
    expect(r.differences.some((d) => d.includes("left out"))).toBe(true);
  });

  it("keeps proper nouns capitalised mid-sentence", () => {
    expect(midSentence("Black Chelsea boots")).toBe("black Chelsea boots");
    expect(midSentence("Oxford shirt")).toBe("Oxford shirt");
    expect(midSentence("Navy blazer")).toBe("navy blazer");
  });
});
