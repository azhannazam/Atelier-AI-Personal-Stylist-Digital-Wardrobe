import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { feedbackInputFor, learnFromFeedback } from "@/lib/stylist";
import { feedbackSchema } from "@/lib/validation";
import { getOwnedOutfit, serializeOutfit } from "@/lib/wardrobe";

/** Like / dislike / save / unsave — updates the outfit and the personalisation weights. */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const o = await getOwnedOutfit(user.id, (await params).id);
  if (!o) throw notFound("Outfit");
  const { type } = feedbackSchema.parse(await readJson(req));
  // Toggling the same rating off removes it without learning twice.
  if ((type === "like" && o.rating === 1) || (type === "dislike" && o.rating === -1)) {
    await db.outfit.update({ where: { id: o.id }, data: { rating: null } });
    return { outfit: serializeOutfit((await getOwnedOutfit(user.id, o.id))!) };
  }
  if ((type === "save" && o.saved) || (type === "unsave" && !o.saved)) return { outfit: serializeOutfit(o) };
  const data = type === "like" ? { rating: 1 } : type === "dislike" ? { rating: -1, saved: false } : { saved: type === "save" };
  await db.$transaction([
    db.outfit.update({ where: { id: o.id }, data }),
    db.userFeedback.create({ data: { userId: user.id, outfitId: o.id, type } }),
  ]);
  await learnFromFeedback(user.id, feedbackInputFor(o, type));
  return { outfit: serializeOutfit((await getOwnedOutfit(user.id, o.id))!) };
});
