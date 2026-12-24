import Link from "next/link";
import { ItemImage } from "@/components/item-image";
import { Swatch } from "@/components/swatch";
import { colorLabel, subLabel } from "@/lib/fashion/labels";
import type { ItemDTO } from "@/lib/wardrobe";

export function ItemCard({ item }: { item: ItemDTO }) {
  return (
    <Link href={`/wardrobe/${item.id}`} className="group block animate-fade-up">
      <div className="relative overflow-hidden rounded-[1.1rem] border border-line bg-paper transition-all duration-300 group-hover:-translate-y-0.5 group-hover:shadow-[var(--shadow-lift)]">
        <ItemImage src={item.thumbUrl} alt={item.name} isIllustration={item.isIllustration} isSample={item.isSample} className="aspect-[4/5]" />
        {item.status === "review" && (
          <span className="absolute right-2 top-2 rounded-full bg-clay px-2 py-0.5 text-[10px] font-medium text-ivory">Review</span>
        )}
      </div>
      <div className="mt-2.5 px-0.5">
        <p className="truncate text-[13.5px] font-medium leading-snug">{item.name}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
          <Swatch hex={item.primaryHex} className="h-2.5 w-2.5" /> {colorLabel(item.primaryColor)} · {subLabel(item.subcategory)}
        </p>
      </div>
    </Link>
  );
}
