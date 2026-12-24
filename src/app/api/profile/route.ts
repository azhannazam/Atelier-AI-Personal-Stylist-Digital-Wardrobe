import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { profileSchema } from "@/lib/validation";

export const PUT = route(async (req) => {
  const user = await requireApiUser();
  const data = profileSchema.parse(await readJson(req));
  const profile = await db.userProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
  return { profile };
});
