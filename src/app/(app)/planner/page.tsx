import { Suspense } from "react";
import { PlannerView } from "@/components/planner-view";
import { PageHeader } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata = { title: "Outfit Planner" };

export default async function PlannerPage() {
  const user = await requireUser();
  const profile = await db.userProfile.findUnique({ where: { userId: user.id }, select: { defaultOccasion: true } });
  return (
    <>
      <PageHeader eyebrow="Outfit planner" title="Plan your week" description="Pick an occasion for each day and let the stylist plan outfits from your wardrobe, without repeating the same pieces day after day." />
      <Suspense><PlannerView defaultOccasion={profile?.defaultOccasion ?? "casual-day"} /></Suspense>
    </>
  );
}
