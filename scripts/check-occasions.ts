/** Dev check: print the top outfits per occasion and the effect of each Improve goal on the sample wardrobe. */
import { generateOutfits, improveOutfit, type ImproveGoal } from "../src/lib/fashion/generator";
import { sampleEngineItems } from "../src/lib/fashion/sample-wardrobe";

const items = sampleEngineItems();
for (const occasion of ["interview", "wedding", "gym", "business-meeting", "casual-day"]) {
  const outs = generateOutfits(items, { occasion }, { count: 3 });
  console.log(`\n## ${occasion}`);
  for (const o of outs) console.log(`  ${Math.round(o.score.total)}  ${o.pieces.map((p) => p.item.name).join(" + ")}${o.score.warnings.length ? `  ⚠ ${o.score.warnings[0]}` : ""}`);
}
const base = generateOutfits(items, { occasion: "casual-day" }, { count: 1 })[0];
console.log(`\n## improve from: ${base.pieces.map((p) => p.item.name).join(" + ")} (${Math.round(base.score.total)})`);
for (const goal of ["better", "more-formal", "more-casual", "more-expensive", "more-minimalist", "more-colourful"] as ImproveGoal[]) {
  const r = improveOutfit(items, base.pieces.map((p) => p.item), { occasion: "casual-day" }, goal);
  console.log(`  ${goal}: ${r.changes.length ? r.changes.join("; ") : "(no change)"} → ${Math.round(r.after)}`);
}
