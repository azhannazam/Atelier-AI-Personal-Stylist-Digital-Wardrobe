/**
 * Flat SVG garment illustrations, generated from subcategory + colour.
 * Used for development sample items and shopping suggestions — always labelled
 * "Illustration" in the UI so they are never mistaken for product photos.
 */
import { hexToRgb, isValidHex, rgbToHex } from "./colors";
import { getSubcategory } from "./taxonomy";

function shade(hex: string, f: number) {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex([r * f, g * f, b * f]);
}

const SHAPES: Record<string, (fill: string, line: string) => string> = {
  tee: (f, l) => `<path d="M62 40 L84 30 Q100 46 116 30 L138 40 L170 72 L150 94 L136 82 L136 206 L64 206 L64 82 L50 94 L30 72 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M84 30 Q100 52 116 30" fill="none" stroke="${l}" stroke-width="3"/>`,
  polo: (f, l) => `<path d="M62 40 L86 30 L100 44 L114 30 L138 40 L170 72 L150 94 L136 82 L136 206 L64 206 L64 82 L50 94 L30 72 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M86 30 L94 52 L100 44 L106 52 L114 30" fill="${f}" stroke="${l}" stroke-width="3"/><circle cx="100" cy="62" r="2.5" fill="${l}"/><circle cx="100" cy="74" r="2.5" fill="${l}"/>`,
  shirt: (f, l) => `<path d="M64 38 L86 28 L100 40 L114 28 L136 38 L162 110 L144 116 L134 84 L136 210 L64 210 L66 84 L56 116 L38 110 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M86 28 L92 50 L100 40 L108 50 L114 28" fill="${f}" stroke="${l}" stroke-width="3"/><line x1="100" y1="44" x2="100" y2="210" stroke="${l}" stroke-width="2"/>${[64, 90, 116, 142, 168].map((y) => `<circle cx="104" cy="${y}" r="2.4" fill="${l}"/>`).join("")}`,
  knit: (f, l) => `<path d="M64 40 L86 32 Q100 42 114 32 L136 40 L164 112 L146 118 L134 86 L136 202 L64 202 L66 86 L54 118 L36 112 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M86 32 Q100 50 114 32" fill="none" stroke="${l}" stroke-width="4"/><path d="M64 194 L136 194 M40 104 L58 110 M160 104 L142 110" stroke="${l}" stroke-width="2"/>`,
  sweat: (f, l) => `<path d="M64 44 L84 32 Q100 26 116 32 L136 44 L164 116 L146 122 L134 90 L136 204 L64 204 L66 90 L54 122 L36 116 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M78 36 Q100 10 122 36 Q110 60 100 60 Q90 60 78 36 Z" fill="${shade(f, 0.88)}" stroke="${l}" stroke-width="3"/><path d="M80 140 L120 140 L124 170 L76 170 Z" fill="none" stroke="${l}" stroke-width="2"/>`,
  dress: (f, l) => `<path d="M80 30 L92 30 Q100 44 108 30 L120 30 L126 80 L118 96 L160 214 L40 214 L82 96 L74 80 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M78 96 L122 96" stroke="${l}" stroke-width="2"/>`,
  trousers: (f, l) => `<path d="M64 26 L136 26 L142 214 L108 214 L100 84 L92 214 L58 214 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M64 40 L136 40" stroke="${l}" stroke-width="2"/><path d="M80 44 L78 200 M120 44 L122 200" stroke="${shade(f, 0.85)}" stroke-width="2"/>`,
  jeans: (f, l) => `<path d="M64 26 L136 26 L142 214 L108 214 L100 84 L92 214 L58 214 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M64 40 L136 40" stroke="${l}" stroke-width="2"/><path d="M70 44 Q80 64 96 48 M130 44 Q120 64 104 48" fill="none" stroke="#C9A23A" stroke-width="2"/>`,
  "casual-pants": (f, l) => `<path d="M60 26 L140 26 L148 200 L140 212 L110 212 L100 84 L90 212 L60 212 L52 200 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M60 40 L140 40" stroke="${l}" stroke-width="2"/><rect x="60" y="110" width="22" height="28" rx="3" fill="none" stroke="${l}" stroke-width="2"/><rect x="118" y="110" width="22" height="28" rx="3" fill="none" stroke="${l}" stroke-width="2"/>`,
  shorts: (f, l) => `<path d="M62 60 L138 60 L148 156 L106 160 L100 112 L94 160 L52 156 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M62 74 L138 74" stroke="${l}" stroke-width="2"/>`,
  skirt: (f, l) => `<path d="M72 56 L128 56 L158 186 L42 186 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M72 70 L128 70" stroke="${l}" stroke-width="2"/>`,
  jacket: (f, l) => `<path d="M62 36 L88 28 L100 60 L112 28 L138 36 L166 120 L148 126 L136 92 L138 210 L62 210 L64 92 L52 126 L34 120 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M88 28 L80 70 L100 110 L120 70 L112 28" fill="${shade(f, 0.9)}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><line x1="100" y1="110" x2="100" y2="210" stroke="${l}" stroke-width="2"/><circle cx="104" cy="134" r="3" fill="${l}"/><circle cx="104" cy="160" r="3" fill="${l}"/>`,
  coat: (f, l) => `<path d="M64 32 L88 26 L100 56 L112 26 L136 32 L162 130 L146 136 L136 98 L144 228 L56 228 L64 98 L54 136 L38 130 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M88 26 L78 76 L100 106 L122 76 L112 26" fill="${shade(f, 0.9)}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><line x1="100" y1="106" x2="100" y2="228" stroke="${l}" stroke-width="2"/>`,
  sneakers: (f, l) => `<path d="M30 150 Q34 112 62 110 L92 108 Q120 130 160 136 Q176 140 176 158 L176 166 L30 166 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M30 166 L176 166 L176 176 L30 176 Z" fill="#F2F2EF" stroke="${l}" stroke-width="3"/><path d="M80 116 L100 128 M90 112 L110 126" stroke="${l}" stroke-width="2"/>`,
  "smart-shoes": (f, l) => `<path d="M26 156 Q30 124 60 122 L100 122 Q136 132 168 140 Q180 146 178 162 L26 162 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M26 162 L178 162 L176 170 L28 170 Z" fill="${shade(f, 0.7)}" stroke="${l}" stroke-width="2"/><path d="M96 126 Q112 138 130 134" fill="none" stroke="${l}" stroke-width="2"/>`,
  boots: (f, l) => `<path d="M60 60 L104 60 L106 132 Q140 138 166 148 Q178 154 176 170 L56 170 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M56 170 L176 170 L176 180 L56 180 Z" fill="${shade(f, 0.65)}" stroke="${l}" stroke-width="2"/>`,
  sandals: (f, l) => `<path d="M40 160 Q44 140 70 138 L150 140 Q172 142 172 160 Q170 170 150 170 L60 170 Q40 170 40 160 Z" fill="${shade(f, 0.8)}" stroke="${l}" stroke-width="3"/><path d="M76 140 Q100 110 124 140 M100 120 L100 140" fill="none" stroke="${f}" stroke-width="9" stroke-linecap="round"/>`,
  watch: (f, l) => `<rect x="84" y="30" width="32" height="64" rx="8" fill="${shade(f, 0.8)}" stroke="${l}" stroke-width="3"/><rect x="84" y="146" width="32" height="64" rx="8" fill="${shade(f, 0.8)}" stroke="${l}" stroke-width="3"/><circle cx="100" cy="120" r="34" fill="${f}" stroke="${l}" stroke-width="4"/><circle cx="100" cy="120" r="26" fill="#FBFAF7" stroke="${l}" stroke-width="2"/><path d="M100 120 L100 102 M100 120 L112 126" stroke="${l}" stroke-width="3" stroke-linecap="round"/>`,
  belt: (f, l) => `<path d="M20 108 L150 108 L150 132 L20 132 Z" fill="${f}" stroke="${l}" stroke-width="3"/><rect x="146" y="98" width="36" height="44" rx="4" fill="none" stroke="#BFC1C4" stroke-width="6"/><line x1="160" y1="120" x2="182" y2="120" stroke="#BFC1C4" stroke-width="4"/>${[50, 70, 90].map((x) => `<circle cx="${x}" cy="120" r="3" fill="${l}"/>`).join("")}`,
  jewellery: (f, l) => `<path d="M60 60 Q100 160 140 60" fill="none" stroke="${f}" stroke-width="5"/><circle cx="100" cy="124" r="12" fill="${f}" stroke="${l}" stroke-width="2"/>`,
  scarf: (f, l) => `<path d="M60 50 Q100 80 140 50 L140 80 Q100 110 60 80 Z M110 86 L130 200 L104 204 L90 92 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/>`,
  tie: (f, l) => `<path d="M90 30 L110 30 L114 46 L104 56 L124 190 L100 214 L76 190 L96 56 L86 46 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/>`,
  cap: (f, l) => `<path d="M46 130 Q46 68 100 66 Q154 68 154 130 Z" fill="${f}" stroke="${l}" stroke-width="3"/><path d="M120 130 Q170 128 186 142 Q160 150 120 142 Z" fill="${shade(f, 0.85)}" stroke="${l}" stroke-width="3"/><circle cx="100" cy="66" r="5" fill="${l}"/>`,
  beanie: (f, l) => `<path d="M52 140 Q52 64 100 62 Q148 64 148 140 Z" fill="${f}" stroke="${l}" stroke-width="3"/><rect x="48" y="128" width="104" height="28" rx="6" fill="${shade(f, 0.88)}" stroke="${l}" stroke-width="3"/>`,
  hijab: (f, l) => `<path d="M100 30 Q150 30 154 92 Q156 128 146 150 L176 214 L24 214 L54 150 Q44 128 46 92 Q50 30 100 30 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><ellipse cx="100" cy="98" rx="30" ry="38" fill="#F3EFE7" stroke="${l}" stroke-width="2"/><path d="M60 156 Q100 176 140 156" fill="none" stroke="${l}" stroke-width="2"/>`,
  hat: (f, l) => `<ellipse cx="100" cy="140" rx="84" ry="18" fill="${f}" stroke="${l}" stroke-width="3"/><path d="M60 138 Q60 78 100 76 Q140 78 140 138 Z" fill="${f}" stroke="${l}" stroke-width="3"/><path d="M60 124 L140 124" stroke="${l}" stroke-width="6"/>`,
  sunglasses: (f, l) => `<path d="M24 100 L176 100" stroke="${l}" stroke-width="4"/><path d="M30 100 L92 100 L88 132 Q60 146 36 130 Z M108 100 L170 100 L164 130 Q140 146 112 132 Z" fill="${f}" stroke="${l}" stroke-width="3"/>`,
  spectacles: (f, l) => `<circle cx="64" cy="116" r="28" fill="#FBFAF7" fill-opacity="0.6" stroke="${f}" stroke-width="6"/><circle cx="136" cy="116" r="28" fill="#FBFAF7" fill-opacity="0.6" stroke="${f}" stroke-width="6"/><path d="M92 112 Q100 104 108 112 M36 110 L18 102 M164 110 L182 102" fill="none" stroke="${f}" stroke-width="5"/>`,
  backpack: (f, l) => `<rect x="54" y="60" width="92" height="140" rx="22" fill="${f}" stroke="${l}" stroke-width="3"/><path d="M80 60 Q80 34 100 34 Q120 34 120 60" fill="none" stroke="${l}" stroke-width="5"/><rect x="70" y="130" width="60" height="44" rx="8" fill="${shade(f, 0.88)}" stroke="${l}" stroke-width="2"/>`,
  tote: (f, l) => `<path d="M50 90 L150 90 L160 210 L40 210 Z" fill="${f}" stroke="${l}" stroke-width="3" stroke-linejoin="round"/><path d="M74 90 Q74 40 100 40 Q126 40 126 90" fill="none" stroke="${l}" stroke-width="5"/>`,
  "small-bag": (f, l) => `<rect x="50" y="110" width="100" height="74" rx="12" fill="${f}" stroke="${l}" stroke-width="3"/><path d="M50 130 L150 130" stroke="${l}" stroke-width="2"/><path d="M60 112 Q100 20 140 112" fill="none" stroke="${l}" stroke-width="3"/>`,
  "work-bag": (f, l) => `<rect x="34" y="92" width="132" height="100" rx="8" fill="${f}" stroke="${l}" stroke-width="3"/><path d="M80 92 L80 72 L120 72 L120 92" fill="none" stroke="${l}" stroke-width="5"/><rect x="92" y="122" width="16" height="10" fill="#BFC1C4"/>`,
};

const GROUP_TO_SHAPE: Record<string, string> = {
  tee: "tee", polo: "polo", shirt: "shirt", knit: "knit", sweat: "sweat", dress: "dress",
  jeans: "jeans", trousers: "trousers", "casual-pants": "casual-pants", shorts: "shorts", skirt: "skirt",
  "tailored-jacket": "jacket", "light-jacket": "shirt", "knit-layer": "knit", "casual-jacket": "jacket", technical: "sweat", coat: "coat",
  sneakers: "sneakers", athletic: "sneakers", "smart-shoes": "smart-shoes", boots: "boots", sandals: "sandals",
  watch: "watch", belt: "belt", jewellery: "jewellery", scarf: "scarf", tie: "tie",
  cap: "cap", beanie: "beanie", hat: "hat", hijab: "hijab", sunglasses: "sunglasses", spectacles: "spectacles",
  backpack: "backpack", tote: "tote", "small-bag": "small-bag", "work-bag": "work-bag",
};

export function illustrationSvg(subcategory: string, hex: string): string {
  const fill = isValidHex(hex) ? (hex.startsWith("#") ? hex : `#${hex}`) : "#8E8E8B";
  const group = getSubcategory(subcategory)?.group ?? "tee";
  const shape = SHAPES[GROUP_TO_SHAPE[group] ?? "tee"] ?? SHAPES.tee;
  const [r, g, b] = hexToRgb(fill);
  const light = 0.299 * r + 0.587 * g + 0.114 * b;
  const line = light < 60 ? "#55555A" : shade(fill, 0.55);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" width="400" height="480"><rect width="200" height="240" fill="#F3EFE7"/><g>${shape(fill, line)}</g></svg>`;
}

export function illustrationUrl(subcategory: string, hex: string) {
  return `/api/illustration?sub=${encodeURIComponent(subcategory)}&hex=${encodeURIComponent(hex.replace("#", ""))}`;
}
