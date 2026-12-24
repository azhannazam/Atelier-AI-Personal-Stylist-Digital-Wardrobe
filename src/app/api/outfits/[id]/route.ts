import { z } from "zod";
import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { getOwnedOutfit, serializeOutfit } from "@/lib/wardrobe";

export const GET = route<{ id: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const o = await getOwnedOutfit(user.id, (await params).id);
  if (!o) throw notFound("Outfit");
  return { outfit: serializeOutfit(o) };
});

const patch = z.object({ name: z.string().trim().min(1).max(80).optional(), saved: z.boolean().optional() });

export const PATCH = route<{ id: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const o = await getOwnedOutfit(user.id, (await params).id);
  if (!o) throw notFound("Outfit");
  const data = patch.parse(await readJson(req));
  await db.outfit.update({ where: { id: o.id }, data });
  return { outfit: serializeOutfit((await getOwnedOutfit(user.id, o.id))!) };
});

export const DELETE = route<{ id: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const o = await getOwnedOutfit(user.id, (await params).id);
  if (!o) throw notFound("Outfit");
  await db.outfit.delete({ where: { id: o.id } });
  return { ok: true };
});
