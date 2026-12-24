import { notFound } from "next/navigation";
import { ItemDetail } from "@/components/item-detail";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { serializeItem } from "@/lib/wardrobe";

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const item = await db.wardrobeItem.findFirst({ where: { id, userId: user.id } });
  if (!item) notFound();
  const savedOutfits = await db.outfit.count({ where: { userId: user.id, saved: true, items: { some: { itemId: id } } } });
  return <ItemDetail initial={serializeItem(item)} savedOutfits={savedOutfits} />;
}
