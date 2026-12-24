import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const profile = await db.userProfile.findUnique({ where: { userId: user.id }, select: { onboardingCompleted: true } });
  if (!profile?.onboardingCompleted) redirect("/onboarding");
  return <AppShell user={{ name: user.name, email: user.email }}>{children}</AppShell>;
}
