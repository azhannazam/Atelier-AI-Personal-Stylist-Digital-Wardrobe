/**
 * Fashion aesthetic profiles. These are hand-written style rules (not scraped content)
 * used by the compatibility engine, the inspiration guides and the AI prompts.
 */

export interface StyleProfile {
  key: string;
  label: string;
  tagline: string;
  description: string;
  formality: [number, number];
  palette: string[]; // named colours
  keyPieces: string[]; // subcategory ids
  avoidPieces: string[];
  fits: string[];
  patterns: string[];
  avoidPatterns: string[];
  materials: string[];
  rules: string[];
}

export const STYLES: StyleProfile[] = [
  {
    key: "old-money", label: "Old Money", tagline: "Inherited elegance, never logos.",
    description: "Understated, heritage-inspired dressing: crisp shirting, knitwear, tailored trousers and leather — in a palette of cream, navy, camel and brown.",
    formality: [3, 5], palette: ["cream", "white", "navy", "camel", "beige", "brown", "light-blue", "forest", "burgundy"],
    keyPieces: ["oxford-shirt", "knit-polo", "polo", "sweater", "chinos", "trousers", "linen-trousers", "loafers", "blazer", "belt", "watch", "linen-shirt", "cardigan"],
    avoidPieces: ["graphic-tee", "hoodie", "joggers", "cargo-pants", "running-shoes", "cap"],
    fits: ["regular", "tailored", "slim"], patterns: ["plain", "striped", "pinstripe", "checked", "houndstooth", "textured"],
    avoidPatterns: ["graphic", "logo", "camo"], materials: ["cotton", "linen", "wool", "cashmere", "leather", "suede", "knit"],
    rules: ["Tuck the shirt and wear a leather belt that matches your shoes.", "No visible logos.", "Fit beats brand — tailored, never tight."],
  },
  {
    key: "minimalist", label: "Minimalist", tagline: "Less, but better.",
    description: "Clean lines, solid colours and a tight neutral palette. Every piece earns its place.",
    formality: [2, 4], palette: ["white", "black", "grey", "charcoal", "cream", "beige", "navy", "light-grey"],
    keyPieces: ["t-shirt", "shirt", "sweater", "trousers", "jeans", "sneakers", "chelsea-boots", "coat", "overshirt", "watch", "tote"],
    avoidPieces: ["graphic-tee"], fits: ["regular", "relaxed", "tailored", "slim"],
    patterns: ["plain", "textured"], avoidPatterns: ["floral", "graphic", "camo", "polka-dot", "plaid"],
    materials: ["cotton", "wool", "knit", "leather", "linen"],
    rules: ["Stick to two or three colours.", "Solid fabrics over prints.", "One subtle accessory at most."],
  },
  {
    key: "streetwear", label: "Streetwear", tagline: "Relaxed volume, bold attitude.",
    description: "Oversized tees and hoodies, cargo or wide trousers, statement sneakers and caps.",
    formality: [1, 2], palette: ["black", "white", "grey", "olive", "khaki", "denim", "red", "orange", "charcoal"],
    keyPieces: ["graphic-tee", "t-shirt", "hoodie", "sweatshirt", "cargo-pants", "jeans", "joggers", "sneakers", "cap", "bucket-hat", "bomber", "crossbody", "backpack"],
    avoidPieces: ["dress-shoes", "suit-jacket", "tie", "dress-shirt"], fits: ["oversized", "relaxed", "wide"],
    patterns: ["plain", "graphic", "logo", "camo", "colour-block"], avoidPatterns: ["pinstripe"],
    materials: ["cotton", "denim", "nylon", "fleece", "canvas"],
    rules: ["Play with volume: oversized on top, relaxed or tapered below.", "Sneakers are the centrepiece.", "One graphic at a time."],
  },
  {
    key: "smart-casual", label: "Smart Casual", tagline: "Polished without trying too hard.",
    description: "The middle ground: collared shirts or knit polos, chinos or dark jeans, clean sneakers or loafers.",
    formality: [2, 4], palette: ["navy", "white", "light-blue", "beige", "grey", "olive", "brown", "camel"],
    keyPieces: ["oxford-shirt", "polo", "knit-polo", "shirt", "chinos", "jeans", "sneakers", "loafers", "overshirt", "blazer", "watch", "belt"],
    avoidPieces: ["joggers", "tank-top", "running-shoes"], fits: ["regular", "slim", "tailored"],
    patterns: ["plain", "striped", "checked", "textured"], avoidPatterns: ["camo"],
    materials: ["cotton", "linen", "wool", "denim", "leather", "suede"],
    rules: ["A collar instantly elevates.", "Clean white sneakers keep it relaxed.", "Match belt to shoes."],
  },
  {
    key: "business-casual", label: "Business Casual", tagline: "Office-ready, meeting-proof.",
    description: "Tailored trousers, button-up shirts, fine knits, blazers and leather shoes.",
    formality: [3, 4], palette: ["navy", "white", "light-blue", "grey", "charcoal", "beige", "brown", "black"],
    keyPieces: ["shirt", "oxford-shirt", "dress-shirt", "knit-polo", "sweater", "trousers", "chinos", "blazer", "loafers", "dress-shoes", "belt", "watch", "briefcase"],
    avoidPieces: ["graphic-tee", "hoodie", "shorts", "sandals", "cargo-pants", "cap"], fits: ["regular", "tailored", "slim"],
    patterns: ["plain", "pinstripe", "striped", "checked"], avoidPatterns: ["graphic", "camo", "floral"],
    materials: ["cotton", "wool", "leather"],
    rules: ["Tailored trousers or chinos, never joggers.", "Leather shoes and a matching belt.", "A blazer adds authority."],
  },
  {
    key: "formal", label: "Formal", tagline: "Sharp lines for the big moments.",
    description: "Suits, dress shirts, ties and polished dress shoes — reserved, dark and immaculate.",
    formality: [4, 5], palette: ["navy", "charcoal", "black", "white", "light-blue", "grey"],
    keyPieces: ["suit-jacket", "blazer", "dress-shirt", "trousers", "dress-shoes", "tie", "belt", "watch", "coat"],
    avoidPieces: ["sneakers", "graphic-tee", "hoodie", "jeans", "shorts", "cap", "backpack"], fits: ["tailored", "slim", "regular"],
    patterns: ["plain", "pinstripe"], avoidPatterns: ["graphic", "camo", "floral", "logo"],
    materials: ["wool", "cotton", "silk", "leather"],
    rules: ["Dark suit, light shirt.", "Shoes darker than trousers.", "Keep accessories minimal and metal tones consistent."],
  },
  {
    key: "casual", label: "Casual", tagline: "Comfortable, easy, everyday.",
    description: "Relaxed basics — tees, jeans, sneakers — combined with care.",
    formality: [1, 3], palette: ["white", "grey", "navy", "denim", "black", "olive", "beige", "light-blue"],
    keyPieces: ["t-shirt", "polo", "jeans", "chinos", "shorts", "sneakers", "hoodie", "denim-jacket", "cap", "backpack"],
    avoidPieces: ["suit-jacket", "tie", "dress-shoes"], fits: ["regular", "relaxed"],
    patterns: ["plain", "striped", "checked", "graphic"], avoidPatterns: [],
    materials: ["cotton", "denim", "canvas"],
    rules: ["Good fit makes basics look intentional.", "Keep it to one statement piece."],
  },
  {
    key: "korean", label: "Korean Fashion", tagline: "Soft layers, relaxed proportion.",
    description: "Clean, layered and slightly oversized: neutral knits, wide trousers, long coats and minimal sneakers.",
    formality: [2, 3], palette: ["cream", "beige", "white", "light-grey", "grey", "black", "sage", "light-blue", "brown"],
    keyPieces: ["t-shirt", "shirt", "sweater", "cardigan", "trousers", "jeans", "sneakers", "coat", "overshirt", "tote", "crossbody"],
    avoidPieces: ["tie"], fits: ["relaxed", "oversized", "wide"],
    patterns: ["plain", "striped", "textured"], avoidPatterns: ["camo"],
    materials: ["cotton", "knit", "wool", "linen"],
    rules: ["Layer a shirt over a tee or under a knit.", "Wide or straight trousers balance an oversized top.", "Soft, muted tones."],
  },
  {
    key: "modest", label: "Modest", tagline: "Covered, considered, contemporary.",
    description: "Longer lines and fuller coverage — tunics, wide trousers, maxi skirts, abayas and baju kurung — finished with a hijab coordinated to the outfit's palette.",
    formality: [2, 4], palette: ["cream", "beige", "camel", "brown", "navy", "black", "sage", "olive", "burgundy", "light-grey", "white", "pink"],
    keyPieces: ["tunic", "abaya", "baju-kurung", "baju-melayu", "hijab", "blouse", "linen-trousers", "trousers", "skirt", "cardigan", "coat", "flats", "loafers", "handbag", "crossbody"],
    avoidPieces: ["tank-top", "shorts", "tailored-shorts"], fits: ["relaxed", "regular", "wide", "oversized"],
    patterns: ["plain", "textured", "floral", "striped", "abstract"], avoidPatterns: ["camo"],
    materials: ["cotton", "linen", "silk", "satin", "polyester", "knit"],
    rules: ["Coordinate the hijab with a colour already in the outfit.", "Choose longer hemlines and relaxed fits; layer a cardigan or long coat over shorter tops.", "Tonal dressing — shades of one colour — looks polished and effortless."],
  },
  {
    key: "japanese-minimalist", label: "Japanese Minimalist", tagline: "Quiet utility, honest fabric.",
    description: "Loose, functional silhouettes in natural fabrics: linen, cotton, earthy and muted tones.",
    formality: [2, 3], palette: ["cream", "beige", "khaki", "olive", "charcoal", "black", "navy", "white", "brown"],
    keyPieces: ["linen-shirt", "t-shirt", "shirt", "linen-trousers", "trousers", "chinos", "overshirt", "cardigan", "sneakers", "tote", "bucket-hat"],
    avoidPieces: ["graphic-tee", "logo"], fits: ["relaxed", "wide", "oversized"],
    patterns: ["plain", "textured", "striped"], avoidPatterns: ["graphic", "logo", "camo"],
    materials: ["linen", "cotton", "wool", "canvas", "denim"],
    rules: ["Natural fibres and earthy tones.", "Volume with ease — never tight.", "Function first."],
  },
  {
    key: "quiet-luxury", label: "Quiet Luxury", tagline: "The expensive whisper.",
    description: "Exceptional basics in rich neutrals: fine knits, tailored trousers, minimal leather — no logos.",
    formality: [3, 5], palette: ["cream", "camel", "beige", "chocolate", "navy", "charcoal", "black", "white", "grey"],
    keyPieces: ["sweater", "knit-polo", "shirt", "trousers", "coat", "loafers", "chelsea-boots", "watch", "belt", "tote", "blazer"],
    avoidPieces: ["graphic-tee", "cargo-pants", "running-shoes", "cap"], fits: ["tailored", "regular", "relaxed"],
    patterns: ["plain", "textured"], avoidPatterns: ["graphic", "logo", "camo", "floral"],
    materials: ["cashmere", "wool", "silk", "leather", "suede", "linen"],
    rules: ["Tonal outfits look most expensive.", "Texture over pattern.", "Remove every logo."],
  },
  {
    key: "vintage", label: "Vintage", tagline: "Borrowed from another decade.",
    description: "Retro-inspired pieces: high-waisted trousers, cardigans, leather jackets, warm earthy colour.",
    formality: [2, 3], palette: ["brown", "rust", "mustard", "olive", "cream", "burgundy", "denim", "camel", "forest"],
    keyPieces: ["shirt", "cardigan", "leather-jacket", "jeans", "trousers", "loafers", "boots", "polo", "hat", "messenger"],
    avoidPieces: ["running-shoes", "windbreaker"], fits: ["regular", "relaxed", "wide"],
    patterns: ["plain", "checked", "plaid", "striped", "houndstooth", "floral", "polka-dot"], avoidPatterns: ["camo"],
    materials: ["corduroy", "wool", "leather", "suede", "denim", "cotton"],
    rules: ["Warm, earthy colours.", "Mix one retro pattern with solids.", "Corduroy and suede add period texture."],
  },
  {
    key: "sporty", label: "Sporty", tagline: "Athletic ease, everyday.",
    description: "Performance and athletic pieces worn with intention: track-inspired layers, sneakers, caps.",
    formality: [1, 2], palette: ["black", "white", "grey", "navy", "red", "blue", "green"],
    keyPieces: ["t-shirt", "hoodie", "sweatshirt", "joggers", "shorts", "running-shoes", "sneakers", "cap", "windbreaker", "backpack"],
    avoidPieces: ["dress-shoes", "loafers", "tie", "suit-jacket", "blazer"], fits: ["regular", "relaxed", "slim"],
    patterns: ["plain", "logo", "colour-block", "striped"], avoidPatterns: ["floral", "houndstooth", "pinstripe"],
    materials: ["polyester", "nylon", "cotton", "fleece"],
    rules: ["Technical fabrics in clean colours.", "Matching tones look deliberate.", "Clean sneakers are essential."],
  },
  {
    key: "techwear", label: "Techwear", tagline: "Function as aesthetic.",
    description: "Dark, technical, weather-ready: shells, cargo pants, utility bags and boots in black and charcoal.",
    formality: [1, 2], palette: ["black", "charcoal", "grey", "olive", "navy"],
    keyPieces: ["windbreaker", "cargo-pants", "joggers", "t-shirt", "hoodie", "sneakers", "boots", "crossbody", "backpack", "cap"],
    avoidPieces: ["loafers", "dress-shoes", "blazer", "tie"], fits: ["slim", "regular", "relaxed"],
    patterns: ["plain", "camo", "textured"], avoidPatterns: ["floral", "polka-dot", "plaid"],
    materials: ["nylon", "polyester", "rubber", "canvas"],
    rules: ["Mostly black and charcoal.", "Straps, pockets and technical fabric.", "Tapered trousers into boots or trainers."],
  },
  {
    key: "preppy", label: "Preppy", tagline: "Campus classic.",
    description: "Polos, Oxford shirts, chinos, cable knits, loafers — with a dose of colour and stripes.",
    formality: [2, 4], palette: ["navy", "white", "light-blue", "red", "forest", "khaki", "beige", "pink", "burgundy"],
    keyPieces: ["polo", "oxford-shirt", "sweater", "cardigan", "chinos", "tailored-shorts", "loafers", "sneakers", "blazer", "belt"],
    avoidPieces: ["cargo-pants", "joggers"], fits: ["regular", "slim"],
    patterns: ["plain", "striped", "checked", "plaid"], avoidPatterns: ["camo", "graphic"],
    materials: ["cotton", "wool", "knit", "leather"],
    rules: ["Collars, stripes and chinos.", "A pop of colour on a navy and khaki base.", "Loafers or clean sneakers."],
  },
  {
    key: "normcore", label: "Normcore", tagline: "Deliberately ordinary.",
    description: "Unremarkable basics worn on purpose: plain tees, straight jeans, fleece, everyday sneakers.",
    formality: [1, 2], palette: ["grey", "navy", "white", "black", "denim", "beige", "light-blue"],
    keyPieces: ["t-shirt", "sweatshirt", "jeans", "chinos", "sneakers", "running-shoes", "cap", "backpack", "windbreaker"],
    avoidPieces: ["suit-jacket", "tie", "dress-shoes"], fits: ["regular", "relaxed"],
    patterns: ["plain"], avoidPatterns: ["graphic", "floral", "camo"],
    materials: ["cotton", "denim", "fleece", "polyester"],
    rules: ["Plain and functional.", "Straight-leg jeans and simple sneakers.", "No statement pieces."],
  },
  {
    key: "gorpcore", label: "Gorpcore", tagline: "Trail-ready, city-worn.",
    description: "Outdoor and hiking gear styled for the city: fleece, shells, cargo shorts, trail shoes and earthy tones.",
    formality: [1, 2], palette: ["olive", "khaki", "brown", "forest", "orange", "black", "grey", "rust", "sage"],
    keyPieces: ["windbreaker", "puffer", "sweatshirt", "t-shirt", "cargo-pants", "shorts", "hiking-boots", "running-shoes", "sneakers", "bucket-hat", "cap", "backpack", "crossbody"],
    avoidPieces: ["loafers", "dress-shoes", "blazer", "tie", "dress-shirt"], fits: ["relaxed", "regular"],
    patterns: ["plain", "colour-block", "camo"], avoidPatterns: ["pinstripe", "floral"],
    materials: ["nylon", "fleece", "polyester", "canvas", "rubber"],
    rules: ["Technical outdoor pieces.", "Earth tones with one bright accent.", "Trail shoes or chunky sneakers."],
  },
];

export const STYLE_MAP = new Map(STYLES.map((s) => [s.key, s]));
export const STYLE_KEYS = STYLES.map((s) => s.key);

export function getStyle(key: string): StyleProfile | undefined {
  return STYLE_MAP.get(key);
}

// ---------------------------------------------------------------------------
// Occasions
// ---------------------------------------------------------------------------

export interface Occasion {
  key: string;
  label: string;
  formality: [number, number];
  suggestedStyles: string[];
  /** subcategories that are inappropriate for the occasion */
  avoid: string[];
}

export const OCCASIONS: Occasion[] = [
  { key: "casual-day", label: "Casual day out", formality: [1, 3], suggestedStyles: ["casual", "minimalist", "smart-casual"], avoid: ["suit-jacket", "tie"] },
  { key: "work-office", label: "Office / work", formality: [3, 4], suggestedStyles: ["business-casual", "smart-casual", "minimalist"], avoid: ["shorts", "tank-top", "sandals", "graphic-tee", "joggers", "hoodie", "running-shoes", "cap", "bucket-hat", "beanie", "sweatshirt"] },
  { key: "business-meeting", label: "Business meeting", formality: [4, 5], suggestedStyles: ["business-casual", "formal", "quiet-luxury"], avoid: ["shorts", "tank-top", "sandals", "graphic-tee", "joggers", "hoodie", "running-shoes", "cap", "sneakers", "sweatshirt", "sunglasses", "cargo-pants", "bucket-hat", "tote", "backpack"] },
  { key: "interview", label: "Job interview", formality: [4, 5], suggestedStyles: ["business-casual", "formal"], avoid: ["shorts", "tank-top", "sandals", "graphic-tee", "joggers", "hoodie", "cap", "running-shoes", "bucket-hat", "sneakers", "sweatshirt", "sunglasses", "backpack", "cargo-pants", "tote"] },
  { key: "campus", label: "Class / campus", formality: [1, 3], suggestedStyles: ["casual", "streetwear", "korean", "preppy"], avoid: ["suit-jacket", "tie", "dress-shoes"] },
  { key: "date-night", label: "Date night", formality: [2, 4], suggestedStyles: ["smart-casual", "minimalist", "old-money"], avoid: ["running-shoes", "joggers", "tank-top", "cap", "bucket-hat", "beanie", "backpack", "hiking-boots", "windbreaker", "sweatshirt", "hoodie"] },
  { key: "party", label: "Party / night out", formality: [2, 4], suggestedStyles: ["streetwear", "smart-casual", "minimalist"], avoid: ["running-shoes", "hiking-boots"] },
  { key: "wedding", label: "Wedding / formal event", formality: [4, 5], suggestedStyles: ["formal", "old-money", "quiet-luxury"], avoid: ["shorts", "sneakers", "graphic-tee", "hoodie", "cap", "joggers", "sandals", "running-shoes", "backpack", "tote", "sweatshirt", "sweater", "cargo-pants", "denim-jacket", "bomber", "windbreaker", "sunglasses", "bucket-hat", "beanie"] },
  { key: "gym", label: "Gym / sport", formality: [1, 1], suggestedStyles: ["sporty"], avoid: ["loafers", "dress-shoes", "blazer", "jeans", "trousers", "shirt", "dress-shirt", "heels", "polo", "knit-polo", "oxford-shirt", "chinos", "overshirt", "belt", "suit-jacket", "boots", "chelsea-boots", "tie", "briefcase", "tote", "linen-shirt", "linen-trousers"] },
  { key: "outdoor", label: "Outdoor / hiking", formality: [1, 2], suggestedStyles: ["gorpcore", "sporty", "techwear"], avoid: ["loafers", "dress-shoes", "blazer", "heels", "suit-jacket"] },
  { key: "travel", label: "Travel", formality: [1, 3], suggestedStyles: ["casual", "minimalist", "techwear"], avoid: ["suit-jacket", "tie", "heels"] },
  { key: "weekend", label: "Relaxed weekend", formality: [1, 2], suggestedStyles: ["casual", "normcore", "japanese-minimalist"], avoid: ["suit-jacket", "tie", "dress-shoes"] },
];

export const OCCASION_MAP = new Map(OCCASIONS.map((o) => [o.key, o]));

export function getOccasion(key: string | null | undefined): Occasion | undefined {
  return key ? OCCASION_MAP.get(key) : undefined;
}

/** Default occasion rotation used when generating a full week at once. */
export const DEFAULT_WEEK_OCCASIONS: Record<number, { occasion: string; style: string }> = {
  0: { occasion: "work-office", style: "smart-casual" },      // Monday
  1: { occasion: "work-office", style: "minimalist" },        // Tuesday
  2: { occasion: "work-office", style: "business-casual" },   // Wednesday
  3: { occasion: "work-office", style: "korean" },            // Thursday
  4: { occasion: "casual-day", style: "streetwear" },         // Friday
  5: { occasion: "weekend", style: "casual" },                // Saturday
  6: { occasion: "weekend", style: "japanese-minimalist" },   // Sunday
};
