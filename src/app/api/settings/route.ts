import { z } from "zod";
import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

const schema = z.object({ trainingConsent: z.boolean().optional(), name: z.string().trim().min(1).max(80).optional() });

export const PATCH = route(async (req) => {
  const user = await requireApiUser();
  const data = schema.parse(await readJson(req));
  const updated = await db.user.update({ where: { id: user.id }, data, select: { id: true, name: true, email: true, trainingConsent: true } });
  return { user: updated };
});
