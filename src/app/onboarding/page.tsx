import { ProfileForm } from "@/components/profile-form";
import { requireUser } from "@/lib/auth/session";
import { loadProfileData } from "@/lib/profile-data";

export const metadata = { title: "Set up your profile" };

export default async function OnboardingPage() {
  const user = await requireUser();
  const initial = await loadProfileData(user.id);
  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-5 py-10 sm:py-16">
      <p className="font-display mb-10 text-3xl">Atelier</p>
      <p className="eyebrow mb-2">Welcome, {user.name.split(" ")[0]}</p>
      <h1 className="font-display mb-3 text-4xl sm:text-5xl">Let’s get to know your style</h1>
      <p className="mb-10 text-[15px] leading-relaxed text-muted">A few quick questions so your stylist can personalise every outfit. There are no wrong answers.</p>
      <ProfileForm initial={initial} mode="onboarding" />
    </div>
  );
}
