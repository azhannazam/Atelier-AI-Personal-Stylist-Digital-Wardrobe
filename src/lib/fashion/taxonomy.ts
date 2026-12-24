/**
 * Fashion taxonomy: categories, subcategories and attribute vocabularies.
 * Single source of truth shared by validation, AI prompts, the engine and the UI.
 */

export const CATEGORIES = [
  { id: "tops", name: "Tops", sortOrder: 1 },
  { id: "bottoms", name: "Bottoms", sortOrder: 2 },
  { id: "outerwear", name: "Outerwear", sortOrder: 3 },
  { id: "shoes", name: "Shoes", sortOrder: 4 },
  { id: "accessories", name: "Accessories", sortOrder: 5 },
  { id: "headwear", name: "Headwear", sortOrder: 6 },
  { id: "eyewear", name: "Eyewear", sortOrder: 7 },
  { id: "bags", name: "Bags", sortOrder: 8 },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as CategoryId[];

export interface SubcategoryDef {
  id: string;
  label: string;
  category: CategoryId;
  /** default formality 1 (lounge) … 5 (formal) */
  formality: number;
  /** default warmth 1 (very light) … 5 (very warm) */
  warmth: number;
  /** similarity group used when matching inspiration items to wardrobe items */
  group: string;
  /** one-piece garments replace top + bottom */
  onePiece?: boolean;
}

export const SUBCATEGORIES: SubcategoryDef[] = [
  // Tops
  { id: "t-shirt", label: "T-shirt", category: "tops", formality: 2, warmth: 1, group: "tee" },
  { id: "graphic-tee", label: "Graphic tee", category: "tops", formality: 1, warmth: 1, group: "tee" },
  { id: "tank-top", label: "Tank top", category: "tops", formality: 1, warmth: 1, group: "tee" },
  { id: "polo", label: "Polo shirt", category: "tops", formality: 3, warmth: 1, group: "polo" },
  { id: "knit-polo", label: "Knitted polo", category: "tops", formality: 3, warmth: 2, group: "polo" },
  { id: "shirt", label: "Shirt", category: "tops", formality: 3, warmth: 2, group: "shirt" },
  { id: "oxford-shirt", label: "Oxford shirt", category: "tops", formality: 3, warmth: 2, group: "shirt" },
  { id: "dress-shirt", label: "Dress shirt", category: "tops", formality: 4, warmth: 2, group: "shirt" },
  { id: "linen-shirt", label: "Linen shirt", category: "tops", formality: 3, warmth: 1, group: "shirt" },
  { id: "blouse", label: "Blouse", category: "tops", formality: 3, warmth: 1, group: "shirt" },
  { id: "sweater", label: "Sweater", category: "tops", formality: 3, warmth: 4, group: "knit" },
  { id: "cardigan-top", label: "Fine-knit top", category: "tops", formality: 3, warmth: 3, group: "knit" },
  { id: "sweatshirt", label: "Sweatshirt", category: "tops", formality: 1, warmth: 3, group: "sweat" },
  { id: "hoodie", label: "Hoodie", category: "tops", formality: 1, warmth: 3, group: "sweat" },
  { id: "dress", label: "Dress", category: "tops", formality: 3, warmth: 1, group: "dress", onePiece: true },
  { id: "tunic", label: "Tunic / long top", category: "tops", formality: 3, warmth: 1, group: "shirt" },
  { id: "abaya", label: "Abaya", category: "tops", formality: 3, warmth: 1, group: "dress", onePiece: true },
  { id: "baju-kurung", label: "Baju kurung", category: "tops", formality: 4, warmth: 1, group: "dress", onePiece: true },
  { id: "baju-melayu", label: "Baju Melayu", category: "tops", formality: 4, warmth: 1, group: "shirt", onePiece: true },
  { id: "jumpsuit", label: "Jumpsuit", category: "tops", formality: 2, warmth: 2, group: "dress", onePiece: true },
  // Bottoms
  { id: "jeans", label: "Jeans", category: "bottoms", formality: 2, warmth: 3, group: "jeans" },
  { id: "trousers", label: "Tailored trousers", category: "bottoms", formality: 4, warmth: 2, group: "trousers" },
  { id: "chinos", label: "Chinos", category: "bottoms", formality: 3, warmth: 2, group: "trousers" },
  { id: "linen-trousers", label: "Linen trousers", category: "bottoms", formality: 3, warmth: 1, group: "trousers" },
  { id: "cargo-pants", label: "Cargo pants", category: "bottoms", formality: 1, warmth: 2, group: "casual-pants" },
  { id: "joggers", label: "Joggers", category: "bottoms", formality: 1, warmth: 2, group: "casual-pants" },
  { id: "shorts", label: "Shorts", category: "bottoms", formality: 1, warmth: 1, group: "shorts" },
  { id: "tailored-shorts", label: "Tailored shorts", category: "bottoms", formality: 2, warmth: 1, group: "shorts" },
  { id: "skirt", label: "Skirt", category: "bottoms", formality: 3, warmth: 1, group: "skirt" },
  // Outerwear
  { id: "blazer", label: "Blazer", category: "outerwear", formality: 4, warmth: 3, group: "tailored-jacket" },
  { id: "suit-jacket", label: "Suit jacket", category: "outerwear", formality: 5, warmth: 3, group: "tailored-jacket" },
  { id: "overshirt", label: "Overshirt", category: "outerwear", formality: 2, warmth: 2, group: "light-jacket" },
  { id: "cardigan", label: "Cardigan", category: "outerwear", formality: 3, warmth: 3, group: "knit-layer" },
  { id: "denim-jacket", label: "Denim jacket", category: "outerwear", formality: 2, warmth: 3, group: "casual-jacket" },
  { id: "bomber", label: "Bomber jacket", category: "outerwear", formality: 2, warmth: 3, group: "casual-jacket" },
  { id: "jacket", label: "Jacket", category: "outerwear", formality: 2, warmth: 3, group: "casual-jacket" },
  { id: "leather-jacket", label: "Leather jacket", category: "outerwear", formality: 2, warmth: 3, group: "casual-jacket" },
  { id: "windbreaker", label: "Windbreaker / shell", category: "outerwear", formality: 1, warmth: 2, group: "technical" },
  { id: "puffer", label: "Puffer jacket", category: "outerwear", formality: 1, warmth: 5, group: "technical" },
  { id: "coat", label: "Coat", category: "outerwear", formality: 4, warmth: 5, group: "coat" },
  { id: "trench-coat", label: "Trench coat", category: "outerwear", formality: 4, warmth: 4, group: "coat" },
  // Shoes
  { id: "sneakers", label: "Sneakers", category: "shoes", formality: 2, warmth: 2, group: "sneakers" },
  { id: "running-shoes", label: "Running shoes", category: "shoes", formality: 1, warmth: 2, group: "athletic" },
  { id: "loafers", label: "Loafers", category: "shoes", formality: 4, warmth: 2, group: "smart-shoes" },
  { id: "dress-shoes", label: "Dress shoes", category: "shoes", formality: 5, warmth: 2, group: "smart-shoes" },
  { id: "boots", label: "Boots", category: "shoes", formality: 3, warmth: 4, group: "boots" },
  { id: "chelsea-boots", label: "Chelsea boots", category: "shoes", formality: 3, warmth: 3, group: "boots" },
  { id: "hiking-boots", label: "Hiking boots", category: "shoes", formality: 1, warmth: 4, group: "athletic" },
  { id: "sandals", label: "Sandals", category: "shoes", formality: 1, warmth: 1, group: "sandals" },
  { id: "heels", label: "Heels", category: "shoes", formality: 4, warmth: 1, group: "smart-shoes" },
  { id: "flats", label: "Flats", category: "shoes", formality: 3, warmth: 1, group: "smart-shoes" },
  // Accessories
  { id: "watch", label: "Watch", category: "accessories", formality: 3, warmth: 0, group: "watch" },
  { id: "belt", label: "Belt", category: "accessories", formality: 3, warmth: 0, group: "belt" },
  { id: "necklace", label: "Necklace", category: "accessories", formality: 3, warmth: 0, group: "jewellery" },
  { id: "bracelet", label: "Bracelet", category: "accessories", formality: 3, warmth: 0, group: "jewellery" },
  { id: "ring", label: "Ring", category: "accessories", formality: 3, warmth: 0, group: "jewellery" },
  { id: "earrings", label: "Earrings", category: "accessories", formality: 3, warmth: 0, group: "jewellery" },
  { id: "scarf", label: "Scarf", category: "accessories", formality: 3, warmth: 2, group: "scarf" },
  { id: "tie", label: "Tie", category: "accessories", formality: 5, warmth: 0, group: "tie" },
  // Headwear
  { id: "cap", label: "Cap", category: "headwear", formality: 1, warmth: 0, group: "cap" },
  { id: "beanie", label: "Beanie", category: "headwear", formality: 1, warmth: 2, group: "beanie" },
  { id: "bucket-hat", label: "Bucket hat", category: "headwear", formality: 1, warmth: 0, group: "hat" },
  { id: "hat", label: "Hat", category: "headwear", formality: 3, warmth: 0, group: "hat" },
  { id: "hijab", label: "Hijab / tudung", category: "headwear", formality: 3, warmth: 1, group: "hijab" },
  // Eyewear
  { id: "sunglasses", label: "Sunglasses", category: "eyewear", formality: 2, warmth: 0, group: "sunglasses" },
  { id: "spectacles", label: "Spectacles", category: "eyewear", formality: 3, warmth: 0, group: "spectacles" },
  // Bags
  { id: "backpack", label: "Backpack", category: "bags", formality: 1, warmth: 0, group: "backpack" },
  { id: "tote", label: "Tote bag", category: "bags", formality: 2, warmth: 0, group: "tote" },
  { id: "crossbody", label: "Crossbody bag", category: "bags", formality: 2, warmth: 0, group: "small-bag" },
  { id: "messenger", label: "Messenger bag", category: "bags", formality: 2, warmth: 0, group: "small-bag" },
  { id: "briefcase", label: "Briefcase", category: "bags", formality: 4, warmth: 0, group: "work-bag" },
  { id: "handbag", label: "Handbag", category: "bags", formality: 3, warmth: 0, group: "small-bag" },
];

export const SUBCATEGORY_MAP = new Map(SUBCATEGORIES.map((s) => [s.id, s]));

export function subcategoriesFor(category: CategoryId) {
  return SUBCATEGORIES.filter((s) => s.category === category);
}

export function getSubcategory(id: string): SubcategoryDef | undefined {
  return SUBCATEGORY_MAP.get(id);
}

export const PATTERNS = [
  "plain", "striped", "pinstripe", "checked", "plaid", "houndstooth", "floral",
  "graphic", "logo", "polka-dot", "camo", "abstract", "textured", "colour-block",
] as const;
export type Pattern = (typeof PATTERNS)[number];

/** Patterns that read as quiet / near-solid when mixing. */
export const SUBTLE_PATTERNS = new Set<string>(["plain", "textured", "pinstripe", "logo"]);

export const FITS = ["slim", "regular", "relaxed", "oversized", "tailored", "wide", "cropped"] as const;
export type Fit = (typeof FITS)[number];

export const MATERIALS = [
  "cotton", "linen", "denim", "wool", "cashmere", "knit", "leather", "suede", "corduroy",
  "polyester", "nylon", "fleece", "silk", "satin", "canvas", "rubber", "metal", "acetate", "other",
] as const;

export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];

export const FORMALITY_LABELS: Record<number, string> = {
  1: "Lounge / athletic",
  2: "Casual",
  3: "Smart casual",
  4: "Business",
  5: "Formal",
};

/** Roles an item can play inside an outfit. */
export type OutfitRole = "top" | "bottom" | "outerwear" | "shoes" | "accessory" | "headwear" | "eyewear" | "bag";

export function roleForCategory(category: string): OutfitRole {
  switch (category) {
    case "tops": return "top";
    case "bottoms": return "bottom";
    case "outerwear": return "outerwear";
    case "shoes": return "shoes";
    case "headwear": return "headwear";
    case "eyewear": return "eyewear";
    case "bags": return "bag";
    default: return "accessory";
  }
}

export const ROLE_ORDER: OutfitRole[] = ["outerwear", "top", "bottom", "shoes", "bag", "headwear", "eyewear", "accessory"];

/**
 * Keyword aliases used to map free-text garment descriptions (from the vision model or users)
 * onto the taxonomy. Longer / more specific phrases win.
 */
export const SUBCATEGORY_ALIASES: Record<string, string[]> = {
  "graphic-tee": ["graphic tee", "graphic t-shirt", "printed t-shirt", "band tee", "logo tee"],
  "tank-top": ["tank top", "tank", "vest top", "singlet", "sleeveless top", "camisole"],
  "t-shirt": ["t-shirt", "tshirt", "t shirt", "tee", "crew neck top"],
  "knit-polo": ["knit polo", "knitted polo", "knitted polo shirt"],
  polo: ["polo shirt", "polo"],
  "oxford-shirt": ["oxford shirt", "oxford", "button-down shirt", "button down shirt"],
  "dress-shirt": ["dress shirt", "formal shirt"],
  "linen-shirt": ["linen shirt"],
  blouse: ["blouse"],
  shirt: ["shirt", "button-up", "button up", "flannel"],
  sweater: ["sweater", "jumper", "pullover", "knit sweater", "crewneck knit", "turtleneck"],
  "cardigan-top": ["fine knit top", "knit top"],
  sweatshirt: ["sweatshirt", "crewneck sweatshirt"],
  hoodie: ["hoodie", "hooded sweatshirt", "hooded"],
  dress: ["dress", "gown", "sundress"],
  tunic: ["tunic", "long top", "kurta", "kaftan top", "longline top"],
  abaya: ["abaya", "jubah"],
  "baju-kurung": ["baju kurung", "kurung", "kebaya"],
  "baju-melayu": ["baju melayu", "teluk belanga", "cekak musang"],
  jumpsuit: ["jumpsuit", "romper", "overalls", "playsuit"],
  jeans: ["jeans", "denim pants", "denim trousers"],
  chinos: ["chinos", "chino", "khakis", "chino pants", "chino trousers"],
  "linen-trousers": ["linen trousers", "linen pants"],
  "cargo-pants": ["cargo pants", "cargo trousers", "cargos", "utility pants"],
  joggers: ["joggers", "sweatpants", "track pants", "jogger"],
  "tailored-shorts": ["tailored shorts", "chino shorts", "bermuda"],
  shorts: ["shorts"],
  skirt: ["skirt"],
  trousers: ["trousers", "pants", "slacks", "dress pants", "tailored trousers", "wide-leg pants"],
  "suit-jacket": ["suit jacket"],
  blazer: ["blazer", "sport coat", "sports jacket"],
  overshirt: ["overshirt", "shacket", "shirt jacket"],
  cardigan: ["cardigan"],
  "denim-jacket": ["denim jacket", "jean jacket", "trucker jacket"],
  bomber: ["bomber"],
  "leather-jacket": ["leather jacket", "biker jacket"],
  windbreaker: ["windbreaker", "rain jacket", "shell jacket", "anorak", "track jacket"],
  puffer: ["puffer", "down jacket", "padded jacket", "quilted jacket"],
  "trench-coat": ["trench coat", "trench"],
  coat: ["coat", "overcoat", "parka", "peacoat"],
  jacket: ["jacket", "harrington", "chore jacket", "field jacket"],
  "running-shoes": ["running shoes", "trainers", "running shoe", "athletic shoes"],
  "hiking-boots": ["hiking boots", "hiking shoes", "trail shoes"],
  "chelsea-boots": ["chelsea boots", "chelsea boot"],
  boots: ["boots", "boot", "combat boots", "ankle boots"],
  loafers: ["loafers", "loafer", "penny loafer", "moccasins", "boat shoes"],
  "dress-shoes": ["dress shoes", "oxfords", "derbies", "derby shoes", "brogues", "oxford shoes"],
  sandals: ["sandals", "slides", "flip flops", "flip-flops", "slippers"],
  heels: ["heels", "pumps", "stilettos"],
  flats: ["flats", "ballet flats", "mary janes"],
  sneakers: ["sneakers", "sneaker", "canvas shoes", "shoes", "kicks"],
  watch: ["watch", "wristwatch", "smartwatch"],
  belt: ["belt"],
  necklace: ["necklace", "chain", "pendant"],
  bracelet: ["bracelet", "bangle"],
  ring: ["ring"],
  earrings: ["earrings", "earring"],
  scarf: ["scarf", "shawl"],
  tie: ["tie", "necktie", "bow tie"],
  cap: ["cap", "baseball cap", "snapback", "dad hat"],
  beanie: ["beanie", "knit hat", "toque"],
  "bucket-hat": ["bucket hat"],
  hat: ["hat", "fedora", "panama hat", "beret"],
  hijab: ["hijab", "tudung", "headscarf", "head scarf", "bawal", "shawl hijab", "instant hijab", "khimar"],
  sunglasses: ["sunglasses", "shades", "sunnies"],
  spectacles: ["glasses", "spectacles", "eyeglasses", "optical frames"],
  backpack: ["backpack", "rucksack"],
  tote: ["tote", "tote bag", "shopper"],
  crossbody: ["crossbody", "cross-body", "sling bag", "belt bag", "fanny pack", "waist bag"],
  messenger: ["messenger bag", "messenger"],
  briefcase: ["briefcase", "laptop bag", "work bag"],
  handbag: ["handbag", "purse", "clutch", "shoulder bag", "bag"],
};

/**
 * Map free text (e.g. "a pair of beige chino trousers") to a subcategory.
 * Prefers matches within `category` when given; longest alias wins.
 */
export function matchSubcategory(text: string, category?: string): SubcategoryDef | undefined {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9 -]/g, " ").replace(/\s+/g, " ")} `;
  let best: { def: SubcategoryDef; len: number; inCat: boolean } | undefined;
  for (const [id, aliases] of Object.entries(SUBCATEGORY_ALIASES)) {
    const def = SUBCATEGORY_MAP.get(id);
    if (!def) continue;
    for (const a of aliases) {
      if (!t.includes(` ${a} `) && !t.includes(` ${a}s `)) continue;
      const inCat = !category || def.category === category;
      const better = !best || (inCat && !best.inCat) || (inCat === best.inCat && a.length > best.len);
      if (better) best = { def, len: a.length, inCat };
    }
  }
  return best?.def;
}

/**
 * Resolve a subcategory from a (possibly wrong) category guess plus free-text type.
 * Specific garment keywords beat the category guess (e.g. category "outerwear" + "chino trousers" → chinos).
 */
export function resolveGarment(categoryGuess: string, typeText: string, fallbackText = "", nameText = ""): SubcategoryDef {
  // Small VLMs are sometimes self-contradictory (category "bottoms", name "T-shirt").
  // Each signal votes for a category; the garment type counts most, the model's category least.
  const signals: { def: SubcategoryDef | undefined; w: number }[] = [
    { def: matchSubcategory(typeText), w: 2 },
    { def: matchSubcategory(nameText), w: 1.5 },
    { def: matchSubcategory(fallbackText, categoryGuess), w: 0.75 },
  ];
  const votes = new Map<string, number>();
  if ((CATEGORY_IDS as string[]).includes(categoryGuess)) votes.set(categoryGuess, 1);
  for (const s of signals) if (s.def) votes.set(s.def.category, (votes.get(s.def.category) ?? 0) + s.w);
  const cat = ([...votes.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? "tops") as CategoryId;
  const pick = signals.find((s) => s.def?.category === cat)?.def
    ?? matchSubcategory(`${typeText} ${nameText} ${fallbackText}`, cat);
  return pick && pick.category === cat ? pick : subcategoriesFor(cat)[0];
}

const PROPER_WORDS = new Set(["chelsea", "oxford", "breton", "derby", "melayu", "harrington", "panama", "cuban", "hawaiian", "converse", "levi's"]);

/** Lower-case a label or item name for use mid-sentence, keeping proper nouns: "Black Chelsea boots" → "black Chelsea boots", "Oxford shirt" → "Oxford shirt". */
export function midSentence(label: string): string {
  const first = label.split(/\s+/)[0] ?? "";
  if (PROPER_WORDS.has(first.toLowerCase()) || /^[A-Z0-9&]{2,}$/.test(first)) return label;
  return label.charAt(0).toLowerCase() + label.slice(1);
}
