import { SettingsView } from "@/components/settings-view";
import { PageHeader } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth/session";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader eyebrow="Settings" title="Account, privacy & AI" description="Manage your data, control how your photos are used, and check the local AI models." />
      <SettingsView user={{ name: user.name, email: user.email, trainingConsent: user.trainingConsent, createdAt: user.createdAt.toISOString() }} />
    </>
  );
}
