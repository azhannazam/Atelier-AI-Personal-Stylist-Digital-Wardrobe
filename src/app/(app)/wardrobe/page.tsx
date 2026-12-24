import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { WardrobeView } from "@/components/wardrobe-view";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";

export const metadata = { title: "My Wardrobe" };

export default function WardrobePage() {
  return (
    <>
      <PageHeader
        eyebrow="Digital wardrobe"
        title="My Wardrobe"
        description="Everything you own, organised by AI. Tap any piece to correct its details."
        actions={<Link href="/wardrobe/add" className={buttonVariants()}><Plus className="h-4 w-4" /> Add items</Link>}
      />
      <Suspense><WardrobeView /></Suspense>
    </>
  );
}
