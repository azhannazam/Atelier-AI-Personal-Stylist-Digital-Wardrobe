import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDate, serializeOutfit } from "@/lib/wardrobe";

export const GET = route(async () => {
  const user = await requireApiUser();
  const rows = await db.outfitHistory.findMany({
    where: { userId: user.id },
    orderBy: { wornOn: "desc" },
    take: 90,
    include: { outfit: { include: { items: { include: { item: true }, orderBy: { position: "asc" } } } } },
  });
  return { history: rows.map((h) => ({ id: h.id, wornOn: formatDate(h.wornOn), source: h.source, outfit: serializeOutfit(h.outfit) })) };
});
