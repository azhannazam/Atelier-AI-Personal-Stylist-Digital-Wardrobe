/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { OutfitDTO } from "@/lib/wardrobe";
import { cn } from "@/lib/utils";

type Item = OutfitDTO["items"][number];

function Tile({ item, className, big, link = true }: { item: Item; className?: string; big?: boolean; link?: boolean }) {
  const inner = (
    <>
      <img src={item.imageUrl} alt={item.name} loading="lazy" className="h-full w-full object-contain p-[7%] drop-shadow-[0_10px_14px_rgba(30,29,27,0.14)] transition-transform duration-500 group-hover:scale-[1.03]" />
      <span className={cn("pointer-events-none absolute inset-x-2 bottom-2 truncate rounded-full bg-ivory/85 px-2 py-0.5 text-center text-[10px] text-ink-soft opacity-0 backdrop-blur transition-opacity group-hover:opacity-100", big && "text-[11px]")}>{item.name}</span>
    </>
  );
  const cls = cn("group relative block overflow-hidden rounded-2xl bg-[#F1ECE3]", className);
  return link ? <Link href={`/wardrobe/${item.id}`} className={cls} title={item.name}>{inner}</Link> : <div className={cls} title={item.name}>{inner}</div>;
}

/**
 * Visual outfit board: the user's own item photos arranged as an editorial flat-lay.
 * This is a composition of separate photos — explicitly NOT a virtual try-on.
 */
export function OutfitBoard({ outfit, compact, className, link = true, sampleBadge = true }: { outfit: Pick<OutfitDTO, "items">; compact?: boolean; className?: string; link?: boolean; sampleBadge?: boolean }) {
  const by = (role: string) => outfit.items.filter((i) => i.role === role);
  const top = by("top")[0];
  const bottom = by("bottom")[0];
  const outer = by("outerwear")[0];
  const shoes = by("shoes")[0];
  const extras = [...by("bag"), ...by("headwear"), ...by("eyewear"), ...by("accessory")];
  const side = [outer, shoes].filter(Boolean) as Item[];
  const hasIllustration = outfit.items.some((i) => i.isIllustration);
  const hasSample = outfit.items.some((i) => i.isSample);

  return (
    <figure className={cn("relative", className)}>
      {hasSample && sampleBadge && (
        <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-full bg-ivory/90 px-2 py-0.5 text-[9.5px] font-medium uppercase tracking-wider text-muted backdrop-blur">
          {outfit.items.every((i) => i.isSample) ? "Sample items" : "Includes samples"}
        </span>
      )}
      <div className={cn("grid grid-cols-[1.45fr_1fr] gap-2 rounded-[1.35rem] border border-line bg-[#F7F3EC] p-2", compact ? "aspect-[4/4.2]" : "aspect-[4/4.4]")}>
        <div className="grid min-h-0 grid-rows-2 gap-2">
          {top ? <Tile item={top} big link={link} className={cn(!bottom && "row-span-2")} /> : <div className="rounded-2xl bg-[#F1ECE3]" />}
          {bottom && <Tile item={bottom} big link={link} />}
        </div>
        <div className="grid min-h-0 gap-2" style={{ gridTemplateRows: `${side.map(() => "1.25fr").join(" ")} ${extras.length ? "1fr" : ""}`.trim() || "1fr" }}>
          {side.map((i) => <Tile key={i.id} item={i} link={link} />)}
          {extras.length > 0 && (
            <div className={cn("grid min-h-0 gap-2", extras.length === 1 ? "grid-cols-1" : "grid-cols-2")}>
              {extras.slice(0, 4).map((i) => <Tile key={i.id} item={i} link={link} />)}
            </div>
          )}
          {side.length === 0 && extras.length === 0 && <div className="rounded-2xl bg-[#F1ECE3]" />}
        </div>
      </div>
      {!compact && (
        <figcaption className="mt-2 text-center text-[11px] text-faint">
          Outfit board — your {hasIllustration ? "items" : "photos"} arranged together, not a virtual try-on
        </figcaption>
      )}
    </figure>
  );
}
