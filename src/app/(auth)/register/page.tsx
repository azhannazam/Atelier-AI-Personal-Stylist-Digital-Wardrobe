import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { inviteOnly } from "@/lib/invite-code";

export const metadata = { title: "Create account" };
// Reads INVITE_ONLY at request time, not at build time.
export const dynamic = "force-dynamic";

export default function RegisterPage() {
  const inviteRequired = inviteOnly();
  return (
    <>
      <p className="font-display mb-8 text-3xl lg:hidden">Atelier</p>
      <h2 className="font-display text-4xl">Create your wardrobe</h2>
      <p className="mb-8 mt-2 text-sm text-muted">It takes a minute. Your photos are never used to train AI models.</p>
      {inviteRequired && <p className="-mt-4 mb-6 text-sm text-muted">Atelier is invite-only for now. You&apos;ll need the invite code you were sent.</p>}
      <Suspense><AuthForm mode="register" inviteRequired={inviteRequired} /></Suspense>
    </>
  );
}
