import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/");
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-ink p-12 text-ivory lg:flex lg:flex-col lg:justify-between">
        <span className="font-display text-3xl">Atelier</span>
        <div className="max-w-lg">
          <p className="eyebrow !text-sand mb-5">Your AI personal stylist</p>
          <h1 className="font-display text-6xl leading-[1.02]">
            Style better with what you own. <em className="text-sand">Buy only what you need.</em>
          </h1>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-ivory/70">
            Photograph your clothes, and Atelier finds the outfits hiding in your wardrobe — for today’s weather, this week’s plans and the looks you love.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3 text-xs text-ivory/60">
          <div className="border-t border-ivory/15 pt-3">Runs on local, open-source AI</div>
          <div className="border-t border-ivory/15 pt-3">Your photos stay private</div>
          <div className="border-t border-ivory/15 pt-3">No paid APIs required</div>
        </div>
        <div aria-hidden className="pointer-events-none absolute -right-24 top-24 h-[420px] w-[420px] rounded-full border border-ivory/10" />
        <div aria-hidden className="pointer-events-none absolute -right-8 top-40 h-[300px] w-[300px] rounded-full border border-sand/20" />
      </section>
      <section className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm animate-fade-up">{children}</div>
      </section>
    </div>
  );
}
