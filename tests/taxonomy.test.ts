import { describe, expect, it } from "vitest";
import { matchSubcategory, resolveGarment, SUBCATEGORIES, SUBCATEGORY_ALIASES } from "@/lib/fashion/taxonomy";

describe("garment text → taxonomy mapping", () => {
  it("every subcategory has aliases", () => {
    for (const s of SUBCATEGORIES) expect(SUBCATEGORY_ALIASES[s.id]?.length, s.id).toBeGreaterThan(0);
  });

  it("prefers the most specific phrase", () => {
    expect(matchSubcategory("beige chino trousers")?.id).toBe("chinos");
    expect(matchSubcategory("white oxford shirt")?.id).toBe("oxford-shirt");
    expect(matchSubcategory("black chelsea boots")?.id).toBe("chelsea-boots");
    expect(matchSubcategory("navy knitted polo")?.id).toBe("knit-polo");
    expect(matchSubcategory("grey hooded sweatshirt")?.id).toBe("hoodie");
    expect(matchSubcategory("a pair of running shoes")?.id).toBe("running-shoes");
  });

  it("corrects a wrong category guess when the type text is specific", () => {
    expect(resolveGarment("outerwear", "chino trousers pants").id).toBe("chinos");
    expect(resolveGarment("bottoms", "low-top sneakers shoes").id).toBe("sneakers");
  });

  it("resolves self-contradictory model output by voting", () => {
    // model said bottoms, but the garment type and name both say T-shirt; description mentions short sleeves
    expect(resolveGarment("bottoms", "crew neck t-shirt", "A white t-shirt with short sleeves", "T-shirt").id).toBe("t-shirt");
    // model category agrees with type text
    expect(resolveGarment("shoes", "chelsea boots", "Brown suede boots", "Brown Chelsea boots").id).toBe("chelsea-boots");
  });

  it("falls back to the category's first subcategory", () => {
    expect(resolveGarment("bags", "something unusual").category).toBe("bags");
    expect(resolveGarment("nonsense", "???").category).toBe("tops");
  });
});

import { mergeTips } from "../src/lib/fashion/explain";
describe("mergeTips", () => {
  it("drops near-duplicate advice but keeps distinct tips", () => {
    const merged = mergeTips(
      ["Try a loose front-tuck on the T-shirt so it doesn't shorten your legs.", "Add a watch for polish."],
      ["Try a loose front-tuck so the oversized top doesn't shorten your legs.", "Roll the chinos once above the ankle."],
    );
    expect(merged).toHaveLength(3);
    expect(merged.filter((t) => t.includes("tuck"))).toHaveLength(1);
  });
});
