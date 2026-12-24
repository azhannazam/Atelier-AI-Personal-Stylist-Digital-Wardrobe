// Dev helper: print engine output for the sample wardrobe.
import { generateOutfits } from "../src/lib/fashion/generator";
import { analyseWardrobe } from "../src/lib/fashion/intelligence";
import { recommendPurchases } from "../src/lib/fashion/shopping";
import { sampleEngineItems } from "../src/lib/fashion/sample-wardrobe";
const W = sampleEngineItems();
for (const ctx of [{ occasion: "work-office", weather: { temperatureC: 31, weatherCode: 1, isDay: true } }, { styles: ["streetwear"] }, { styles: ["old-money"] }]) {
  console.log("\n=== ", JSON.stringify(ctx));
  for (const o of generateOutfits(W, ctx as any, { count: 3 })) {
    console.log(`${o.score.total.toFixed(1)} ${o.name} [${o.styles}] :: ${o.pieces.map((p) => p.item.name).join(" | ")}`);
    console.log("   reasons:", o.score.reasons.slice(0, 3).join(" / "));
    console.log("   warn:", o.score.warnings.join(" / "), " tips:", o.score.tips.slice(0, 2).join(" / "));
    console.log("   alts:", o.alternatives.map((a) => a.note).join(" / "));
  }
}
const r = analyseWardrobe(W);
console.log("\ncombos", r.totalCombos, "good", r.goodCombos, "top items", r.items.slice(0, 6).map((i) => `${i.name}:${i.versatility}%/${i.goodCombos}`).join(", "));
console.log("gaps", r.gaps.map((g) => g.message));
console.log("styles", r.styleCoverage.slice(0, 6).map((s) => `${s.label}:${s.outfits}`).join(", "));
for (const s of recommendPurchases(W, {})) console.log("BUY", s.archetype.name, s.unlockCount, s.improvedCount, "::", s.reason);
