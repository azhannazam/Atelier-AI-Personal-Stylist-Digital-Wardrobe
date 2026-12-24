"use client";
import { OutfitCard } from "@/components/outfit-card";
import type { OutfitDTO } from "@/lib/wardrobe";

/** Outfit detail: keeps the URL in step when a swap/improve produces a new outfit record. */
export function OutfitDetail({ outfit }: { outfit: OutfitDTO }) {
  return (
    <OutfitCard
      outfit={outfit}
      onChange={(o) => {
        // Keep the address on the version being shown (edits can create or switch outfits).
        if (window.location.pathname !== `/outfits/${o.id}`) window.history.replaceState(null, "", `/outfits/${o.id}`);
      }}
    />
  );
}
