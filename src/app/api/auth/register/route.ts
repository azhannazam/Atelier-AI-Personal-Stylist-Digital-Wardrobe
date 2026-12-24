import { route, readJson } from "@/lib/api";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validation";

export const POST = route(async (req) => {
  if (!rateLimit(`register:${clientIp(req)}`, 30, 60 * 60_000)) throw new ApiError(429, "Too many sign-up attempts. Please try again later.");
  const data = registerSchema.parse(await readJson(req));
  const exists = await db.user.findUnique({ where: { email: data.email } });
  if (exists) throw new ApiError(409, "An account with this email already exists.");
  const user = await db.user.create({
    data: { email: data.email, name: data.name, passwordHash: await hashPassword(data.password), profile: { create: {} } },
  });
  await createSession(user.id);
  return { ok: true, user: { id: user.id, name: user.name, email: user.email } };
});
