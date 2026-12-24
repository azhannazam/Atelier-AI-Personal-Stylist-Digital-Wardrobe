import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const GET = route(async () => {
  const user = await requireApiUser();
  const profile = await db.userProfile.findUnique({ where: { userId: user.id } });
  return { user, profile };
});
