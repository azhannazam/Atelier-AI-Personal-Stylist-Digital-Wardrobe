import { Suspense } from "react";
import { StylistView } from "@/components/stylist-view";
import { PageHeader } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata = { title: "AI Stylist" };

export default async function StylistPage() {
  const user = await requireUser();
  const [items, profile] = await Promise.all([
    db.wardrobeItem.findMany({ where: { userId: user.id, archived: false, status: "ready" }, select: { id: true, name: true, categoryId: true }, orderBy: [{ categoryId: "asc" }, { name: "asc" }] }),
    db.userProfile.findUnique({ where: { userId: user.id }, select: { defaultOccasion: true, styles: true } }),
  ]);
  return (
    <>
      <PageHeader eyebrow="AI personal stylist" title="Create an outfit" description="Tell your stylist where you're going and how you want to feel. Every outfit is built only from clothes you already own." />
      <Suspense><StylistView items={items} defaultOccasion={profile?.defaultOccasion ?? "casual-day"} profileStyles={profile?.styles ?? []} /></Suspense>
    </>
  );
}
