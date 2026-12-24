import { z } from "zod";
import { route, readJson } from "@/lib/api";
import { verifyPassword } from "@/lib/auth/password";
import { destroySession, requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/errors";
import { deleteUserFiles } from "@/lib/storage";

const schema = z.object({ password: z.string().min(1).max(128), confirm: z.literal("DELETE") });

/** Permanently delete the account, all database rows (cascade) and every stored photo. */
export const DELETE = route(async (req) => {
  const user = await requireApiUser();
  const { password } = schema.parse(await readJson(req));
  const row = await db.user.findUnique({ where: { id: user.id } });
  if (!row || !(await verifyPassword(password, row.passwordHash))) throw new ApiError(403, "Password is incorrect.");
  await destroySession();
  await db.user.delete({ where: { id: user.id } });
  await deleteUserFiles(user.id);
  return { ok: true };
});
