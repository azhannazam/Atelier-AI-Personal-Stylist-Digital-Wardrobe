import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OutfitDetail } from "@/components/outfit-detail";
import { requireUser } from "@/lib/auth/session";
import { getOwnedOutfit, serializeOutfit } from "@/lib/wardrobe";

export default async function OutfitPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const o = await getOwnedOutfit(user.id, (await params).id);
  if (!o) notFound();
  return (
    <div>
      <Link href="/stylist?tab=saved" className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Saved outfits</Link>
      <OutfitDetail outfit={serializeOutfit(o)} />
    </div>
  );
}
