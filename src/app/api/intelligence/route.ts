import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { analyseWardrobe } from "@/lib/fashion/intelligence";
import { itemImage, loadWardrobe } from "@/lib/wardrobe";

/** Wardrobe Intelligence report (differentiator A). Computed fresh from the real wardrobe. */
export const GET = route(async () => {
  const user = await requireApiUser();
  const { rows, items } = await loadWardrobe(user.id);
  const report = analyseWardrobe(items);
  const media = Object.fromEntries(rows.map((r) => [r.id, { name: r.name, primaryHex: r.primaryHex, categoryId: r.categoryId, ...itemImage(r) }]));
  return { report, media };
});
