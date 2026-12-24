import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

/** Learned personalisation weights — transparent and resettable. */
export const GET = route(async () => {
  const user = await requireApiUser();
  const prefs = await db.fashionPreference.findMany({ where: { userId: user.id }, orderBy: { weight: "desc" } });
  return { count: prefs.length, styles: prefs.filter((p) => p.key.startsWith("style:")).map((p) => ({ key: p.key.slice(6), weight: p.weight })) };
});

export const DELETE = route(async () => {
  const user = await requireApiUser();
  const { count } = await db.fashionPreference.deleteMany({ where: { userId: user.id } });
  return { ok: true, removed: count };
});
