/**
 * DEVELOPMENT SAMPLE DATA — clearly labelled as such in the UI (isSample = true).
 * Mirrors the example wardrobe in the product brief. Used for tests, demos and
 * the optional "Load sample wardrobe" action; never mixed silently with real items.
 */
import type { EngineItem } from "./types";

type SampleSeed = Omit<EngineItem, "id" | "secondaryColors" | "seasons"> & { key: string; seasons?: string[]; secondaryColors?: string[] };

const ALL = ["spring", "summer", "autumn", "winter"];
const WARM = ["spring", "summer"];

export const SAMPLE_ITEMS: SampleSeed[] = [
  { key: "tee-white", name: "White oversized T-shirt", category: "tops", subcategory: "t-shirt", primaryColor: "white", primaryHex: "#F4F3EF", pattern: "plain", material: "cotton", fit: "oversized", styles: ["minimalist", "casual", "streetwear"], formality: 2, warmth: 1, seasons: WARM },
  { key: "polo-navy", name: "Navy polo", category: "tops", subcategory: "polo", primaryColor: "navy", primaryHex: "#1F2A44", pattern: "plain", material: "cotton", fit: "regular", styles: ["smart-casual", "preppy", "old-money"], formality: 3, warmth: 1, seasons: WARM },
  { key: "oxford-lightblue", name: "Light blue Oxford shirt", category: "tops", subcategory: "oxford-shirt", primaryColor: "light-blue", primaryHex: "#A9C4DE", pattern: "plain", material: "cotton", fit: "regular", styles: ["old-money", "smart-casual", "business-casual", "preppy"], formality: 3, warmth: 2, seasons: ALL },
  { key: "tee-black", name: "Black crew T-shirt", category: "tops", subcategory: "t-shirt", primaryColor: "black", primaryHex: "#181818", pattern: "plain", material: "cotton", fit: "regular", styles: ["minimalist", "streetwear", "techwear"], formality: 2, warmth: 1, seasons: WARM },
  { key: "knit-cream", name: "Cream knit sweater", category: "tops", subcategory: "sweater", primaryColor: "cream", primaryHex: "#EEE6D3", pattern: "textured", material: "knit", fit: "relaxed", styles: ["quiet-luxury", "old-money", "korean"], formality: 3, warmth: 4, seasons: ["autumn", "winter"] },
  { key: "hoodie-grey", name: "Grey hoodie", category: "tops", subcategory: "hoodie", primaryColor: "grey", primaryHex: "#8F8F8C", pattern: "plain", material: "cotton", fit: "relaxed", styles: ["streetwear", "casual", "sporty"], formality: 1, warmth: 3, seasons: ["spring", "autumn", "winter"] },
  { key: "trousers-black", name: "Black tailored trousers", category: "bottoms", subcategory: "trousers", primaryColor: "black", primaryHex: "#1A1A1A", pattern: "plain", material: "wool", fit: "tailored", styles: ["minimalist", "business-casual", "formal", "smart-casual"], formality: 4, warmth: 2, seasons: ALL },
  { key: "chinos-beige", name: "Beige chinos", category: "bottoms", subcategory: "chinos", primaryColor: "beige", primaryHex: "#D6C4A3", pattern: "plain", material: "cotton", fit: "slim", styles: ["smart-casual", "old-money", "preppy"], formality: 3, warmth: 2, seasons: ALL },
  { key: "jeans-indigo", name: "Dark indigo jeans", category: "bottoms", subcategory: "jeans", primaryColor: "denim", primaryHex: "#2E3F5C", pattern: "plain", material: "denim", fit: "regular", styles: ["casual", "smart-casual", "minimalist"], formality: 2, warmth: 3, seasons: ALL },
  { key: "shorts-olive", name: "Olive shorts", category: "bottoms", subcategory: "shorts", primaryColor: "olive", primaryHex: "#5E6238", pattern: "plain", material: "cotton", fit: "regular", styles: ["casual", "gorpcore"], formality: 1, warmth: 1, seasons: WARM },
  { key: "overshirt-olive", name: "Olive overshirt", category: "outerwear", subcategory: "overshirt", primaryColor: "olive", primaryHex: "#5B5F3A", pattern: "plain", material: "cotton", fit: "relaxed", styles: ["casual", "japanese-minimalist", "smart-casual"], formality: 2, warmth: 2, seasons: ["spring", "autumn"] },
  { key: "blazer-navy", name: "Navy blazer", category: "outerwear", subcategory: "blazer", primaryColor: "navy", primaryHex: "#1D2740", pattern: "plain", material: "wool", fit: "tailored", styles: ["old-money", "business-casual", "smart-casual", "formal"], formality: 4, warmth: 3, seasons: ["spring", "autumn", "winter"] },
  { key: "sneakers-white", name: "White sneakers", category: "shoes", subcategory: "sneakers", primaryColor: "white", primaryHex: "#F2F2EF", pattern: "plain", material: "leather", fit: null, styles: ["minimalist", "casual", "smart-casual", "streetwear", "korean"], formality: 2, warmth: 2, seasons: ALL },
  { key: "loafers-black", name: "Black loafers", category: "shoes", subcategory: "loafers", primaryColor: "black", primaryHex: "#141414", pattern: "plain", material: "leather", fit: null, styles: ["old-money", "business-casual", "smart-casual", "quiet-luxury"], formality: 4, warmth: 2, seasons: ALL },
  { key: "watch-silver", name: "Silver watch", category: "accessories", subcategory: "watch", primaryColor: "silver", primaryHex: "#BFC1C4", pattern: "plain", material: "metal", fit: null, styles: ["minimalist", "old-money", "business-casual", "smart-casual"], formality: 3, warmth: 0, seasons: ALL },
  { key: "belt-black", name: "Black leather belt", category: "accessories", subcategory: "belt", primaryColor: "black", primaryHex: "#161616", pattern: "plain", material: "leather", fit: null, styles: ["business-casual", "smart-casual", "old-money"], formality: 3, warmth: 0, seasons: ALL },
  { key: "cap-black", name: "Black cap", category: "headwear", subcategory: "cap", primaryColor: "black", primaryHex: "#151515", pattern: "plain", material: "cotton", fit: null, styles: ["streetwear", "casual", "sporty"], formality: 1, warmth: 0, seasons: ALL },
  { key: "sunglasses-black", name: "Black sunglasses", category: "eyewear", subcategory: "sunglasses", primaryColor: "black", primaryHex: "#111111", pattern: "plain", material: "acetate", fit: null, styles: ["minimalist", "streetwear", "casual"], formality: 2, warmth: 0, seasons: ALL },
  { key: "tote-canvas", name: "Natural canvas tote", category: "bags", subcategory: "tote", primaryColor: "cream", primaryHex: "#E6DCC6", pattern: "plain", material: "canvas", fit: null, styles: ["japanese-minimalist", "korean", "minimalist", "casual"], formality: 2, warmth: 0, seasons: ALL },
];

export function sampleEngineItems(): EngineItem[] {
  return SAMPLE_ITEMS.map(({ key, ...rest }) => ({
    ...rest,
    id: key,
    secondaryColors: rest.secondaryColors ?? [],
    seasons: rest.seasons ?? ALL,
    wearCount: 0,
  }));
}
