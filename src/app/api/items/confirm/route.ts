import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { bulkConfirmSchema } from "@/lib/validation";

/**
 * Confirm several items in one go (after the user has looked over what the AI detected).
 * Only the signed-in user's own items that are still waiting for review are changed;
 * other ids are ignored, so nobody can touch someone else's wardrobe this way.
 */
export const POST = route(async (req) => {
  const user = await requireApiUser();
  const { ids } = bulkConfirmSchema.parse(await readJson(req));
  const where = { userId: user.id, id: { in: [...new Set(ids)] }, status: "review" as const };
  const targets = await db.wardrobeItem.findMany({ where, select: { id: true } });
  if (targets.length) {
    await db.wardrobeItem.updateMany({ where: { userId: user.id, id: { in: targets.map((t) => t.id) }, status: "review" }, data: { status: "ready" } });
  }
  return { confirmed: targets.map((t) => t.id) };
});
