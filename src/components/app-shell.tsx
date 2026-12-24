"use client";
import { CalendarDays, Ellipsis, Images, LogOut, MessageCircle, Settings, Shirt, ShoppingBag, Sparkles, Sun, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";

export const NAV = [
  { href: "/", label: "Home", icon: Sun },
  { href: "/wardrobe", label: "My Wardrobe", icon: Shirt },
  { href: "/stylist", label: "AI Stylist", icon: Sparkles },
  { href: "/planner", label: "Outfit Planner", icon: CalendarDays },
  { href: "/inspiration", label: "Fashion Inspiration", icon: Images },
  { href: "/shopping", label: "Shopping Assistant", icon: ShoppingBag },
  { href: "/chat", label: "AI Chat", icon: MessageCircle },
  { href: "/profile", label: "My Profile", icon: UserRound },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

const MOBILE = ["/", "/wardrobe", "/stylist", "/planner"];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ user, children }: { user: { name: string; email: string }; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [moreOpen, setMoreOpen] = React.useState(false);
  React.useEffect(() => setMoreOpen(false), [pathname]);
  React.useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMoreOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
    router.refresh();
  };

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col border-r border-line bg-paper/70 px-4 py-6 backdrop-blur lg:flex">
        <Link href="/" className="mb-8 flex items-baseline gap-2 px-3">
          <span className="font-display text-[1.9rem] leading-none">Atelier</span>
          <span className="eyebrow !text-[9px]">AI stylist</span>
        </Link>
        <nav className="flex flex-1 flex-col gap-0.5" aria-label="Main">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] transition-colors", active ? "bg-ink text-ivory" : "text-ink-soft hover:bg-sand-soft/70")}
              >
                <Icon className={cn("h-[18px] w-[18px]", active ? "text-ivory" : "text-muted group-hover:text-ink")} strokeWidth={1.7} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 rounded-2xl border border-line bg-ivory p-3">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
          <button onClick={logout} className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink">
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line/70 bg-cream/85 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/" className="font-display text-2xl leading-none">Atelier</Link>
        <Link href="/chat" className="-mr-1 rounded-full p-3 text-ink-soft hover:bg-sand-soft" aria-label="AI Chat"><MessageCircle className="h-5 w-5" strokeWidth={1.7} /></Link>
      </header>

      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">{children}</main>

      {/* Mobile bottom navigation */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 backdrop-blur lg:hidden" aria-label="Main">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {NAV.filter((n) => MOBILE.includes(n.href)).map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("flex flex-col items-center gap-1 py-2.5 text-[10.5px]", active ? "text-ink" : "text-muted")}>
                <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2 : 1.6} />
                {label.replace("My ", "").replace("Outfit ", "").replace("AI ", "")}
              </Link>
            );
          })}
          <button onClick={() => setMoreOpen(true)} className={cn("flex flex-col items-center gap-1 py-2.5 text-[10.5px]", moreOpen ? "text-ink" : "text-muted")} aria-haspopup="dialog">
            <Ellipsis className="h-[21px] w-[21px]" strokeWidth={1.6} />
            More
          </button>
        </div>
      </nav>

      {/* Mobile "More" sheet */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="More">
          <button className="absolute inset-0 animate-fade bg-ink/30" aria-label="Close menu" onClick={() => setMoreOpen(false)} />
          <div className="pb-safe absolute inset-x-0 bottom-0 animate-fade-up rounded-t-[1.75rem] border-t border-line bg-paper px-4 pt-3">
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="eyebrow">Menu</span>
              <button autoFocus onClick={() => setMoreOpen(false)} className="rounded-full p-2.5 text-muted" aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2 pb-4">
              {NAV.filter((n) => !MOBILE.includes(n.href)).map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className={cn("flex flex-col items-center gap-2 rounded-2xl border border-line bg-ivory px-2 py-4 text-center text-[12px]", isActive(pathname, href) && "border-ink")}>
                  <Icon className="h-5 w-5 text-ink-soft" strokeWidth={1.6} />
                  {label}
                </Link>
              ))}
              <button onClick={logout} className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-ivory px-2 py-4 text-[12px] text-muted">
                <LogOut className="h-5 w-5" strokeWidth={1.6} /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
