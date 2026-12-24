import { enumerateCores } from "../src/lib/fashion/intelligence";
import { scoreOutfit } from "../src/lib/fashion/compatibility";
import { sampleEngineItems } from "../src/lib/fashion/sample-wardrobe";
import { roleForCategory } from "../src/lib/fashion/taxonomy";
const W = sampleEngineItems(); const m = new Map(W.map((i) => [i.id, i]));
const c = enumerateCores(W).sort((a, b) => a.score - b.score);
console.log(c.map((x) => x.score).join(" "));
for (const x of [...c.slice(0, 5), ...c.slice(-3)]) {
  const s = scoreOutfit(x.ids.map((id) => ({ item: m.get(id)!, role: roleForCategory(m.get(id)!.category) })));
  console.log(x.score, x.ids.join(","), JSON.stringify(Object.fromEntries(Object.entries(s.breakdown).map(([k, v]) => [k, +v.toFixed(2)]))));
}
