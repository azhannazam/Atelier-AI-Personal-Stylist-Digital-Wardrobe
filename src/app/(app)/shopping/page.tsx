import { ShoppingView } from "@/components/shopping-view";
import { PageHeader } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth/session";

export const metadata = { title: "Shopping Assistant" };

export default async function ShoppingPage() {
  await requireUser();
  return (
    <>
      <PageHeader eyebrow="Smart shopping" title="What's worth buying next" description="Suggestions based on the gaps in your wardrobe, ranked by how many new outfits each piece would create with what you already own." />
      <ShoppingView />
    </>
  );
}
