import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { InspirationDetail } from "@/components/inspiration-detail";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { serializeInspiration } from "@/lib/inspiration-dto";

export const metadata = { title: "Recreate this look" };

export default async function InspirationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const row = await db.savedInspiration.findFirst({ where: { id: (await params).id, userId: user.id } });
  if (!row) notFound();
  const insp = serializeInspiration(row);
  return (
    <div>
      <Link href="/inspiration" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Inspiration</Link>
      <h1 className="mb-6 font-display text-[2.2rem] leading-tight sm:text-5xl">{insp.title}</h1>
      <Suspense><InspirationDetail initial={insp} /></Suspense>
    </div>
  );
}
