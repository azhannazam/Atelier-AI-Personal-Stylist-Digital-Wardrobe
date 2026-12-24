import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <p className="font-display mb-8 text-3xl lg:hidden">Atelier</p>
      <h2 className="font-display text-4xl">Welcome back</h2>
      <p className="mb-8 mt-2 text-sm text-muted">Sign in to see today’s outfit.</p>
      <Suspense><AuthForm mode="login" /></Suspense>
    </>
  );
}
