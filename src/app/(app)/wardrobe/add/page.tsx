import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { UploadPanel } from "@/components/upload-panel";
import { PageHeader } from "@/components/ui/misc";

export const metadata = { title: "Add items" };

export default async function AddItemsPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/wardrobe" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Wardrobe</Link>
      <PageHeader eyebrow="Digital wardrobe" title="Add items" description="Photograph your clothes and accessories. AI identifies the category, colours, pattern and style — you confirm or correct it." />
      <UploadPanel welcome={welcome === "1"} />
    </div>
  );
}
