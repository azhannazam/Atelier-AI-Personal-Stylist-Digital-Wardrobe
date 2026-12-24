import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <>
      <p className="font-display mb-8 text-3xl lg:hidden">Atelier</p>
      <h2 className="font-display text-4xl">Create your wardrobe</h2>
      <p className="mb-8 mt-2 text-sm text-muted">It takes a minute. Your photos are never used to train AI models.</p>
      <Suspense><AuthForm mode="register" /></Suspense>
    </>
  );
}
