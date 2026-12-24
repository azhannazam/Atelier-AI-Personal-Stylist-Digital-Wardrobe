import { route, readJson } from "@/lib/api";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";

// Real bcrypt hash compared when the email does not exist, so response time doesn't reveal accounts.
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword("not-a-real-password"));

export const POST = route(async (req) => {
  const data = loginSchema.parse(await readJson(req));
  // Per-account limit (cannot be bypassed by changing IP headers) plus a per-IP limit.
  const okEmail = rateLimit(`login-email:${data.email}`, 10, 15 * 60_000);
  const okIp = rateLimit(`login-ip:${clientIp(req)}`, 100, 15 * 60_000);
  if (!okEmail || !okIp) throw new ApiError(429, "Too many attempts. Please wait 15 minutes and try again.");
  const user = await db.user.findUnique({ where: { email: data.email } });
  const ok = await verifyPassword(data.password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !ok) throw new ApiError(401, "Email or password is incorrect.");
  await createSession(user.id);
  const profile = await db.userProfile.findUnique({ where: { userId: user.id }, select: { onboardingCompleted: true } });
  return { ok: true, onboardingCompleted: !!profile?.onboardingCompleted };
});
