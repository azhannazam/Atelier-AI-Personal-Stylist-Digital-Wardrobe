"use client";
import { BadgeCheck, Check, ExternalLink, Plus, RotateCcw, ShoppingBag, Sparkles, X } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { RetailerLinks, type RetailerLink } from "@/components/retailer-links";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { EmptyState, Notice, Skeleton } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client";
import { NAMED_COLORS } from "@/lib/fashion/colors";
import { categoryLabel, styleLabel } from "@/lib/fashion/labels";
import { STYLES } from "@/lib/fashion/styles";
import { CATEGORIES } from "@/lib/fashion/taxonomy";
import { cn } from "@/lib/utils";

interface Rec {
  key: string; name: string; category: string; subcategory: string; color: string; colorLabel: string; styles: string[];
  reason: string; unlockCount: number; improvedCount: number;
  complements: { id: string; name: string; count: number; thumbUrl?: string }[];
  illustrationUrl: string; links: RetailerLink[]; status: "suggested" | "dismissed" | "purchased";
}
interface RetailerInfo { key: string; name: string; homeUrl: string; verified: RetailerLink["verified"]; priceTier: string; kind: string; categories: string[]; note: string | null }
interface ShoppingResponse {
  itemCount: number;
  budgetOrdering?: string | null;
  budget: { budgetMin: number | null; budgetMax: number | null; currency: string; preferredBrands: string[] } | null;
  priceNotice: string;
  retailers: RetailerInfo[];
  recommendations: Rec[];
}

const KIND_LABEL: Record<string, string> = { "high-street": "High street", sportswear: "Sportswear", accessories: "Shoes, bags & accessories", headwear: "Caps & hats", "local-label": "Malaysian labels", "multi-brand": "Multi-brand" };
const TIER_LABEL: Record<string, string> = { budget: "Budget-friendly", mid: "Mid-range", premium: "Premium", unrated: "Not rated" };
const VERIFY_LABEL: Record<RetailerLink["verified"], string> = { verified: "Search link checked", "partly-verified": "Page loads (results in browser)", unverified: "Not confirmed — homepage always works" };

export function ShoppingView() {
  const toast = useToast();
  const [filters, setFilters] = React.useState({ category: "", color: "", style: "", kind: "", tier: "", retailer: "" });
  const [showDismissed, setShowDismissed] = React.useState(false);
  const [data, setData] = React.useState<ShoppingResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    const q = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]);
    if (showDismissed) q.set("showDismissed", "1");
    try {
      setError(null);
      setData(await api<ShoppingResponse>(`/api/shopping?${q}`));
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, [filters, showDismissed]);
  React.useEffect(() => { load(); }, [load]);

  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLSelectElement>) => setFilters((f) => ({ ...f, [k]: e.target.value }));
  const active = Object.values(filters).filter(Boolean).length;

  async function setStatus(rec: Rec, status: Rec["status"]) {
    try {
      await api(`/api/shopping/${encodeURIComponent(rec.key)}`, { method: "PATCH", body: { status } });
      setData((d) => d && { ...d, recommendations: showDismissed || status === "suggested" ? d.recommendations.map((r) => (r.key === rec.key ? { ...r, status } : r)) : d.recommendations.filter((r) => r.key !== rec.key) });
      if (status === "purchased") toast("Nice! Add a photo of it to your wardrobe so the stylist can use it.", "success");
      if (status === "dismissed") toast("Hidden. You won't see this suggestion again.", "info");
    } catch (e) { toast((e as Error).message, "error"); }
  }

  const bestKey = data?.recommendations.find((r) => r.status === "suggested")?.key;
  const b = data?.budget;
  const budgetText = b && (b.budgetMin != null || b.budgetMax != null)
    ? `${b.currency} ${b.budgetMin ?? 0}${b.budgetMax != null ? `–${b.budgetMax}` : "+"} per item`
    : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
        <Notice>
          <strong className="font-medium">Buy smarter, not more.</strong> Every suggestion is ranked by how many new outfits it unlocks with clothes you already own.
          If it doesn&apos;t make your wardrobe work harder, it isn&apos;t listed.
        </Notice>
        <Notice>
          {budgetText ? <>Your budget: <strong className="font-medium">{budgetText}</strong> · </> : <>No budget set · </>}
          <Link href="/profile" className="underline underline-offset-2">{budgetText ? "change" : "add one"} in your profile</Link>. {data?.budgetOrdering ? `${data.budgetOrdering} ` : ""}{data?.priceNotice ?? ""}
        </Notice>
      </div>

      <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-paper p-3">
        <FilterSelect label="Category" value={filters.category} onChange={set("category")} options={CATEGORIES.map((c) => ({ value: c.id, label: c.name }))} />
        <FilterSelect label="Colour" value={filters.color} onChange={set("color")} options={NAMED_COLORS.map((c) => ({ value: c.name, label: c.label }))} />
        <FilterSelect label="Aesthetic" value={filters.style} onChange={set("style")} options={STYLES.map((s) => ({ value: s.key, label: s.label }))} />
        <FilterSelect label="Store type" value={filters.kind} onChange={set("kind")} options={Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))} />
        <FilterSelect label="Price positioning" value={filters.tier} onChange={set("tier")} options={["budget", "mid"].map((t) => ({ value: t, label: TIER_LABEL[t] }))} />
        <FilterSelect label="Store" value={filters.retailer} onChange={set("retailer")} options={(data?.retailers ?? []).map((r) => ({ value: r.key, label: r.name }))} />
        <div className="ml-auto flex items-center gap-3 pb-1.5">
          <label className="flex items-center gap-2 text-[13px] text-ink-soft"><input type="checkbox" className="accent-ink" checked={showDismissed} onChange={(e) => setShowDismissed(e.target.checked)} /> Show hidden & bought</label>
          {active > 0 && <Button variant="ghost" size="sm" onClick={() => setFilters({ category: "", color: "", style: "", kind: "", tier: "", retailer: "" })}><X className="h-3.5 w-3.5" /> Clear ({active})</Button>}
        </div>
      </div>

      {error && <Notice tone="warning">{error} <button className="underline" onClick={load}>Retry</button></Notice>}

      {loading && !data ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[30rem] rounded-[1.5rem]" />)}</div>
      ) : data && data.itemCount < 3 ? (
        <EmptyState icon={<ShoppingBag className="h-6 w-6" />} title="Add your wardrobe first" description="Smart shopping works out what you're missing from what you already own. Add at least a top, a bottom and a pair of shoes." action={<Link href="/wardrobe/add" className={buttonVariants()}><Plus className="h-4 w-4" /> Add clothes</Link>} />
      ) : data && data.recommendations.length === 0 ? (
        <EmptyState icon={<Sparkles className="h-6 w-6" />} title={active ? "Nothing matches these filters" : "Your wardrobe is well balanced"} description={active ? "Try removing a filter." : "No single purchase would unlock enough new outfits to be worth it right now. That's a good thing."} />
      ) : data ? (
        <ul className={cn("grid gap-4 md:grid-cols-2 xl:grid-cols-3", loading && "opacity-60 transition-opacity")}>
          {data.recommendations.map((r) => (
            <li key={r.key} className={cn("flex flex-col rounded-[1.5rem] border border-line bg-paper p-4", r.status !== "suggested" && "opacity-70")}>
              <div className="relative overflow-hidden rounded-2xl bg-[#F3EFE7]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.illustrationUrl} alt="" className="mx-auto aspect-[4/3] h-full object-contain p-4" />
                <span className="absolute left-2 top-2 rounded-full bg-ivory/90 px-2 py-0.5 text-[9.5px] font-medium uppercase tracking-wider text-muted">Illustration · not a product photo</span>
                {r.key === bestKey && !active && <span className="absolute bottom-2 right-2"><Badge variant="dark">Best next buy</Badge></span>}
              </div>
              <div className="mt-4 flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-2xl leading-tight">{r.name}</h3>
                  <p className="mt-0.5 text-xs text-muted">{categoryLabel(r.category)} · {r.colorLabel}</p>
                </div>
                {r.status !== "suggested" && <Badge variant={r.status === "purchased" ? "success" : "outline"}>{r.status === "purchased" ? "Bought" : "Hidden"}</Badge>}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {r.unlockCount > 0 && <span className="rounded-full bg-ink px-3 py-1 text-xs font-medium text-ivory tabular-nums">Unlocks {r.unlockCount} new outfit{r.unlockCount === 1 ? "" : "s"}</span>}
                {r.improvedCount > 0 && <span className={cn("rounded-full px-3 py-1 text-xs tabular-nums", r.unlockCount > 0 ? "bg-sand-soft text-ink-soft" : "bg-ink font-medium text-ivory")}>Improves {r.improvedCount} outfit{r.improvedCount === 1 ? "" : "s"}</span>}
              </div>
              <p className="mt-3 text-[13.5px] leading-relaxed text-ink-soft">{r.reason}</p>
              {r.complements.length > 0 && (
                <div className="mt-3">
                  <p className="eyebrow mb-1.5">Pairs with what you own</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {r.complements.slice(0, 4).map((c) => (
                      <li key={c.id}>
                        <Link href={`/wardrobe/${c.id}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ivory py-1 pl-1 pr-2.5 text-[11.5px] hover:border-line-strong" title={`${c.count} outfit${c.count === 1 ? "" : "s"} together`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {c.thumbUrl && <img src={c.thumbUrl} alt="" className="h-5 w-5 rounded-full bg-[#F1ECE3] object-contain" />}
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {r.styles.length > 0 && <p className="mt-3 text-[11px] text-muted">Suits: {r.styles.slice(0, 4).map(styleLabel).join(", ")}</p>}
              <div className="mt-auto pt-4">
                <p className="eyebrow">Search at</p>
                <RetailerLinks links={r.links} max={4} />
                <div className="mt-4 flex gap-2 border-t border-line pt-3">
                  {r.status === "suggested" ? (
                    <>
                      <Button size="sm" variant="secondary" onClick={() => setStatus(r, "purchased")}><Check className="h-3.5 w-3.5" /> I bought this</Button>
                      <Button size="sm" variant="ghost" onClick={() => setStatus(r, "dismissed")}><X className="h-3.5 w-3.5" /> Not for me</Button>
                    </>
                  ) : (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => setStatus(r, "suggested")}><RotateCcw className="h-3.5 w-3.5" /> Undo</Button>
                      {r.status === "purchased" && <Link href="/wardrobe/add" className={buttonVariants({ size: "sm", variant: "secondary" })}><Plus className="h-3.5 w-3.5" /> Add to wardrobe</Link>}
                    </>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {data && (
        <details className="rounded-2xl border border-line bg-ivory p-4 text-[13px]">
          <summary className="cursor-pointer font-medium">About these stores and links</summary>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Links open each store&apos;s own search page for the suggested item. We checked whether each search link loads (24 Dec 2026). Some stores block
            automated checks, so their search link is marked unconfirmed — their homepage always works. Price positioning is a rough description of the store,
            not a product price. Prices and stock are never shown because we can&apos;t verify them.
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="text-muted"><tr><th className="py-1.5 pr-3 font-medium">Store</th><th className="pr-3 font-medium">Type</th><th className="pr-3 font-medium">Positioning</th><th className="pr-3 font-medium">Search link</th></tr></thead>
              <tbody>
                {data.retailers.map((r) => (
                  <tr key={r.key} className="border-t border-line">
                    <td className="py-1.5 pr-3"><a href={r.homeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">{r.name} <ExternalLink className="h-3 w-3 text-faint" /></a></td>
                    <td className="pr-3 text-ink-soft">{KIND_LABEL[r.kind] ?? r.kind}</td>
                    <td className="pr-3 text-ink-soft">{TIER_LABEL[r.priceTier] ?? r.priceTier}</td>
                    <td className="pr-3 text-ink-soft" title={r.note ?? undefined}>
                      {r.verified === "verified" && <BadgeCheck className="mr-1 inline h-3.5 w-3.5 text-sage" aria-hidden />}{VERIFY_LABEL[r.verified]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="flex min-w-[8.5rem] flex-1 flex-col gap-1 text-[11px] font-medium text-muted sm:flex-none">
      {label}
      <Select value={value} onChange={onChange} className="h-9 text-[13px]">
        <option value="">Any</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </Select>
    </label>
  );
}
