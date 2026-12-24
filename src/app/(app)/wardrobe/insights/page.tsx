import Link from "next/link";
import { AlertCircle, AlertTriangle, ArrowLeft, Info, Sparkles } from "lucide-react";
import { ItemImage } from "@/components/item-image";
import { Swatch } from "@/components/swatch";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth/session";
import { analyseWardrobe, GOOD_OUTFIT_THRESHOLD } from "@/lib/fashion/intelligence";
import { categoryLabel, formalityLabel } from "@/lib/fashion/labels";
import { CATEGORIES } from "@/lib/fashion/taxonomy";
import { wardrobeReadiness } from "@/lib/stylist";
import { cn } from "@/lib/utils";
import { itemImage, loadWardrobe } from "@/lib/wardrobe";

export const metadata = { title: "Wardrobe Intelligence" };

/** One horizontal bar with its value always printed beside it (identity never colour-alone). */
function Bar({ label, value, max, display, href }: { label: React.ReactNode; value: number; max: number; display?: string; href?: string }) {
  const pct = max > 0 ? Math.max(value > 0 ? 2 : 0, Math.round((value / max) * 100)) : 0;
  const row = (
    <div className="group grid grid-cols-[minmax(0,10.5rem)_1fr_2.5rem] items-center gap-3 rounded-lg px-1 py-1.5 hover:bg-sand-soft/50" title={`${typeof label === "string" ? label : ""}: ${display ?? value}`}>
      <span className="truncate text-[13px] text-ink-soft">{label}</span>
      <div className="h-2 overflow-hidden rounded-r-[4px] bg-sand-soft">
        <div className="h-full rounded-r-[4px] bg-ink" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-right text-xs tabular-nums text-muted">{display ?? value}</span>
    </div>
  );
  return href ? <Link href={href} className="block">{row}</Link> : row;
}

function Stat({ value, label, hint }: { value: React.ReactNode; label: string; hint?: string }) {
  return (
    <Card className="p-5">
      <div className="font-display text-4xl leading-none text-ink">{value}</div>
      <div className="mt-2 text-[13px] font-medium text-ink-soft">{label}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </Card>
  );
}

const SEVERITY = {
  high: { icon: AlertCircle, label: "Important", cls: "text-rose" },
  medium: { icon: AlertTriangle, label: "Worth fixing", cls: "text-clay" },
  low: { icon: Info, label: "Minor", cls: "text-muted" },
} as const;

export default async function InsightsPage() {
  const user = await requireUser();
  const { rows, items } = await loadWardrobe(user.id);
  const media = new Map(rows.map((r) => [r.id, { name: r.name, ...itemImage(r), isSample: r.isSample }]));

  const back = (
    <Link href="/wardrobe" className={buttonVariants({ variant: "ghost", size: "sm" })}><ArrowLeft className="h-4 w-4" /> Wardrobe</Link>
  );

  const readiness = wardrobeReadiness(items);
  if (!readiness.ready) {
    return (
      <>
        <PageHeader eyebrow="Wardrobe intelligence" title="Know what your wardrobe can do" actions={back} />
        <EmptyState icon={<Sparkles className="h-6 w-6" />} title="Add a few more pieces first" description={`The analysis needs at least a top, a bottom and a pair of shoes that are confirmed (not waiting for review). Still missing: ${readiness.missing.join(" and ")}.`} action={<Link href="/wardrobe/add" className={buttonVariants()}>Add clothes</Link>} />
      </>
    );
  }

  const r = analyseWardrobe(items);
  const coreItems = r.items.filter((i) => ["tops", "bottoms", "shoes"].includes(i.category));
  const maxStyle = Math.max(1, ...r.styleCoverage.map((s) => s.outfits));
  const maxColor = Math.max(1, ...r.colorBalance.map((c) => c.count));
  const formality = [1, 2, 3, 4, 5].map((n) => ({ n, count: r.formalityDistribution[n] ?? 0 }));
  const maxFormality = Math.max(1, ...formality.map((f) => f.count));
  const maxCat = Math.max(1, ...Object.values(r.categoryCounts));
  const goodPct = r.totalCombos ? Math.round((r.goodCombos / r.totalCombos) * 100) : 0;

  return (
    <>
      <PageHeader
        eyebrow="Wardrobe intelligence"
        title="Know what your wardrobe can do"
        description={`Every top, bottom and pair of shoes is combined and scored by the styling engine. An outfit counts as "good" when it scores ${GOOD_OUTFIT_THRESHOLD} or more out of 100.`}
        actions={back}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat value={r.totalItems} label="Confirmed pieces" />
        <Stat value={r.goodCombos} label="Good outfits possible" hint={`${goodPct}% of ${r.totalCombos} combinations`} />
        <Stat value={`${Math.round(r.neutralRatio * 100)}%`} label="Neutral colours" hint="Neutrals make pieces easier to mix" />
        <Stat value={r.underused.length} label="Underused pieces" hint="Versatile but rarely worn" />
      </div>

      {r.gaps.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-2xl">What&apos;s holding your wardrobe back</h2>
          <ul className="mt-4 space-y-2">
            {r.gaps.map((g, i) => {
              const s = SEVERITY[g.severity];
              return (
                <li key={i} className="flex items-start gap-3 rounded-2xl border border-line bg-ivory px-4 py-3">
                  <s.icon className={cn("mt-0.5 h-4 w-4 shrink-0", s.cls)} aria-hidden />
                  <div className="text-[13.5px] leading-relaxed text-ink-soft">
                    <span className={cn("mr-2 text-[11px] font-semibold uppercase tracking-wider", s.cls)}>{s.label}</span>
                    {g.message}
                  </div>
                </li>
              );
            })}
          </ul>
          <Link href="/shopping" className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "mt-4")}>See which purchases would fill these gaps</Link>
        </section>
      )}

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-xl">Most versatile pieces</h2>
          <p className="mt-1 text-xs text-muted">Share of possible combinations with this piece that score as good outfits.</p>
          <div className="mt-4 space-y-0.5">
            {coreItems.slice(0, 8).map((it) => (
              <Bar key={it.id} href={`/wardrobe/${it.id}`} label={it.name} value={it.versatility} max={100} display={`${it.versatility}%`} />
            ))}
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-xl">Underused but versatile</h2>
          <p className="mt-1 text-xs text-muted">These pieces work in many outfits, but you&apos;ve worn them less than your average.</p>
          {r.underused.length === 0 ? (
            <p className="mt-6 text-sm text-muted">Nothing stands out — you&apos;re getting good use from your versatile pieces. Wear counts go up when you mark an outfit as worn.</p>
          ) : (
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {r.underused.map((it) => {
                const m = media.get(it.id);
                return (
                  <li key={it.id}>
                    <Link href={`/stylist?include=${it.id}`} className="group block">
                      <ItemImage src={m?.thumbUrl ?? ""} alt={it.name} isIllustration={m?.isIllustration} isSample={m?.isSample} className="aspect-square rounded-xl" />
                      <div className="mt-1.5 truncate text-[13px] text-ink group-hover:underline">{it.name}</div>
                      <div className="text-[11px] text-muted">Worn {it.wearCount}× · {it.goodCombos} good outfits</div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {r.underused.length > 0 && <p className="mt-3 text-xs text-muted">Tap a piece to style an outfit around it.</p>}
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-xl">Style coverage</h2>
          <p className="mt-1 text-xs text-muted">How many good outfits express each aesthetic. Tap one to generate it.</p>
          <div className="mt-4 space-y-0.5">
            {r.styleCoverage.map((s) => (
              <Bar key={s.key} href={`/stylist?style=${s.key}`} label={s.label} value={s.outfits} max={maxStyle} />
            ))}
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-xl">Colour balance</h2>
            <p className="mt-1 text-xs text-muted">Main colour of each piece.</p>
            <div className="mt-4 space-y-0.5">
              {r.colorBalance.map((c) => (
                <Bar key={c.name} label={<span className="inline-flex items-center gap-2"><Swatch hex={c.hex} className="h-3.5 w-3.5" title={c.label} />{c.label}{c.neutral && <span className="text-[10.5px] text-faint">neutral</span>}</span>} value={c.count} max={maxColor} />
              ))}
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-xl">Formality spread</h2>
            <p className="mt-1 text-xs text-muted">Tops, bottoms, shoes and outerwear by dress level.</p>
            <div className="mt-4 space-y-0.5">
              {formality.map((f) => <Bar key={f.n} label={formalityLabel(f.n)} value={f.count} max={maxFormality} />)}
            </div>
          </Card>
        </div>

        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-xl">Pieces by category</h2>
          <div className="mt-4 space-y-0.5">
            {CATEGORIES.map((c) => <Bar key={c.id} label={categoryLabel(c.id)} value={r.categoryCounts[c.id] ?? 0} max={maxCat} href={`/wardrobe?category=${c.id}`} />)}
          </div>
        </Card>

        {r.orphans.length > 0 && (
          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-xl">Hard to pair</h2>
            <p className="mt-1 text-xs text-muted">These pieces appear in one good outfit or none with what you own now.</p>
            <ul className="mt-4 space-y-2">
              {r.orphans.map((o) => {
                const m = media.get(o.id);
                return (
                  <li key={o.id}>
                    <Link href={`/wardrobe/${o.id}`} className="flex items-center gap-3 rounded-xl p-1 hover:bg-sand-soft/50">
                      <ItemImage src={m?.thumbUrl ?? ""} alt={o.name} isIllustration={m?.isIllustration} label={false} className="h-12 w-12 shrink-0 rounded-lg" />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] text-ink">{o.name}</div>
                        <div className="text-[11px] text-muted">{categoryLabel(o.category)} · {o.goodCombos} good outfit{o.goodCombos === 1 ? "" : "s"}</div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>

      {r.topCombos.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-2xl">Your strongest combinations</h2>
          <p className="mt-1 text-[13px] text-muted">Highest-scoring top, bottom and shoe combinations in your wardrobe.</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {r.topCombos.slice(0, 6).map((c) => (
              <li key={c.ids.join("-")}>
                <Link href={`/stylist?include=${c.ids[0]}`} className="flex items-center gap-3 rounded-2xl border border-line bg-ivory p-3 hover:border-line-strong">
                  <div className="flex -space-x-2">
                    {c.ids.map((id) => {
                      const m = media.get(id);
                      return <ItemImage key={id} src={m?.thumbUrl ?? ""} alt={m?.name ?? ""} isIllustration={m?.isIllustration} label={false} className="h-14 w-14 rounded-xl ring-2 ring-ivory" />;
                    })}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-[12.5px] leading-snug text-ink-soft">{c.ids.map((id) => media.get(id)?.name).join(" + ")}</div>
                    <div className="mt-1 text-[11px] tabular-nums text-muted">Score {Math.round(c.score)}</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-10 text-xs leading-relaxed text-faint">
        Scores come from the rule-based styling engine (colour harmony, formality, style, proportion and pattern rules). They are
        recomputed from your confirmed items every time you open this page.
      </p>
    </>
  );
}
