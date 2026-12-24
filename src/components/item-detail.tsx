"use client";
import { ArrowLeft, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { ItemEditor } from "@/components/item-editor";
import { ItemImage } from "@/components/item-image";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { ItemDTO } from "@/lib/wardrobe";

export function ItemDetail({ initial, savedOutfits }: { initial: ItemDTO; savedOutfits: number }) {
  const router = useRouter();
  const [item, setItem] = React.useState(initial);
  return (
    <div>
      <Link href="/wardrobe" className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Wardrobe</Link>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="lg:sticky lg:top-8 lg:self-start">
          <ItemImage src={item.imageUrl} alt={item.name} isIllustration={item.isIllustration} isSample={item.isSample} className="aspect-[4/5] rounded-[var(--radius-card)] border border-line" />
          <div className="mt-4 flex flex-wrap gap-2">
            {item.status === "review" ? <Badge variant="warning">Needs review</Badge> : <Badge variant="success">Confirmed</Badge>}
            <Badge variant="outline">Worn {item.wearCount}×</Badge>
            {savedOutfits > 0 && <Badge variant="outline">In {savedOutfits} saved outfit{savedOutfits > 1 ? "s" : ""}</Badge>}
            {item.bgRemoved && <Badge variant="outline">Background removed</Badge>}
          </div>
          {item.status === "ready" && (
            <Link href={`/stylist?include=${item.id}`} className={buttonVariants({ variant: "outline", className: "mt-5 w-full" })}>
              <Sparkles className="h-4 w-4" /> Style this piece
            </Link>
          )}
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-paper p-5 sm:p-7">
          <h1 className="font-display mb-5 text-3xl sm:text-4xl">{item.name}</h1>
          <ItemEditor item={item} onSaved={(i) => { setItem(i); router.refresh(); }} onDeleted={() => { router.replace("/wardrobe"); router.refresh(); }} />
        </div>
      </div>
    </div>
  );
}
