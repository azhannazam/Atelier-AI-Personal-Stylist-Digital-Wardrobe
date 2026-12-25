import { route, readJson } from "@/lib/api";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/errors";
import { hashInviteCode, inviteOnly } from "@/lib/invite-code";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validation";

const BAD_INVITE = "That invite code isn't valid, has expired or has already been used.";

export const POST = route(async (req) => {
  if (!rateLimit(`register:${clientIp(req)}`, 30, 60 * 60_000)) throw new ApiError(429, "Too many sign-up attempts. Please try again later.");
  const data = registerSchema.parse(await readJson(req));
  const needsInvite = inviteOnly();
  if (needsInvite && !data.inviteCode) throw new ApiError(403, "Atelier is invite-only. Please enter your invite code.", "invite_required");
  // Checked before the email, so people without an invite can't probe which emails have accounts.
  if (needsInvite) {
    const valid = await db.invite.findFirst({ where: { codeHash: hashInviteCode(data.inviteCode!), usedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } });
    if (!valid) throw new ApiError(403, BAD_INVITE, "invite_invalid");
  }

  const exists = await db.user.findUnique({ where: { email: data.email } });
  if (exists) throw new ApiError(409, "An account with this email already exists.");
  const passwordHash = await hashPassword(data.password);

  // Claiming the invite and creating the user happen together, so a code can only ever be used once.
  const user = await db.$transaction(async (tx) => {
    const created = await tx.user.create({ data: { email: data.email, name: data.name, passwordHash, profile: { create: {} } } });
    if (needsInvite) {
      const claimed = await tx.invite.updateMany({
        where: { codeHash: hashInviteCode(data.inviteCode!), usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date(), usedById: created.id },
      });
      if (claimed.count !== 1) throw new ApiError(403, BAD_INVITE, "invite_invalid");
    }
    return created;
  }).catch((err) => {
    // Two sign-ups racing for the same email.
    if (err && typeof err === "object" && "code" in err && err.code === "P2002") throw new ApiError(409, "An account with this email already exists.");
    throw err;
  });

  await createSession(user.id);
  return { ok: true, user: { id: user.id, name: user.name, email: user.email } };
});
