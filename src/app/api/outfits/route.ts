import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { serializeOutfit } from "@/lib/wardrobe";

export const GET = route(async (req) => {
  const user = await requireApiUser();
  const saved = req.nextUrl.searchParams.get("saved") === "1";
  const outfits = await db.outfit.findMany({
    where: { userId: user.id, ...(saved ? { saved: true } : {}) },
    orderBy: { updatedAt: "desc" },
    take: saved ? 100 : 30,
    include: { items: { include: { item: true }, orderBy: { position: "asc" } } },
  });
  return { outfits: outfits.map(serializeOutfit) };
});
