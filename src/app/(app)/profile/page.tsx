import { ProfileForm } from "@/components/profile-form";
import { PageHeader } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth/session";
import { loadProfileData } from "@/lib/profile-data";

export const metadata = { title: "My Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const initial = await loadProfileData(user.id);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Personal fashion profile" title="My Profile" description="Your stylist uses these preferences for every recommendation. Update them whenever your taste or routine changes." />
      <ProfileForm initial={initial} mode="edit" />
    </div>
  );
}
