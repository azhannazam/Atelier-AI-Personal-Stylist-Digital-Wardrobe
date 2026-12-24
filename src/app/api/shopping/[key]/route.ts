import { z } from "zod";
import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";

const schema = z.object({ status: z.enum(["suggested", "dismissed", "purchased"]) });

export const PATCH = route<{ key: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const { key } = await params;
  const { status } = schema.parse(await readJson(req));
  const { count } = await db.shoppingRecommendation.updateMany({ where: { userId: user.id, archetypeKey: key }, data: { status } });
  if (!count) throw notFound("Recommendation");
  return { ok: true, status };
});
