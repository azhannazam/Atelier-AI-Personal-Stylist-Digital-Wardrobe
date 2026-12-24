import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-cream px-6 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-3 font-display text-5xl">Nothing hangs here</h1>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">This page doesn&apos;t exist, or it belongs to someone else&apos;s wardrobe.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <Link href="/" className={buttonVariants()}>Back to today</Link>
        <Link href="/wardrobe" className={buttonVariants({ variant: "secondary" })}>My wardrobe</Link>
      </div>
    </main>
  );
}
