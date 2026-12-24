import { InspirationView } from "@/components/inspiration-view";
import { PageHeader } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata = { title: "Fashion Inspiration" };

export default async function InspirationPage() {
  const user = await requireUser();
  const profile = await db.userProfile.findUnique({ where: { userId: user.id }, select: { styles: true } });
  return (
    <>
      <PageHeader eyebrow="Fashion inspiration" title="Recreate looks you love" description="Save looks from anywhere you're allowed to, and Atelier rebuilds them from the clothes you already own, telling you honestly what's different." />
      <InspirationView profileStyles={profile?.styles ?? []} />
    </>
  );
}
