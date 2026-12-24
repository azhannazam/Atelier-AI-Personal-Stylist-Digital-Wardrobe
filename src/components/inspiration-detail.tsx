"use client";
import { ArrowRight, BadgeCheck, CircleDashed, ExternalLink, Link2, Plus, ScanSearch, Sparkles, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { OutfitBoard } from "@/components/outfit-board";
import { OutfitCard } from "@/components/outfit-card";
import { RetailerLinks, type RetailerLink } from "@/components/retailer-links";
import { Palette, Swatch } from "@/components/swatch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Select } from "@/components/ui/input";
import { Meter, Notice, Skeleton } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client";
import { getColor, NAMED_COLORS } from "@/lib/fashion/colors";
import { categoryLabel, colorLabel, styleLabel, subLabel } from "@/lib/fashion/labels";
import type { ReferenceAnalysis, ReferenceItem } from "@/lib/fashion/recreate";
import { getStyle } from "@/lib/fashion/styles";
import { CATEGORIES, midSentence, subcategoriesFor, type CategoryId } from "@/lib/fashion/taxonomy";
import type { InspirationDTO } from "@/lib/inspiration-dto";
import type { OutfitDTO } from "@/lib/wardrobe";
import { cn, safeHost } from "@/lib/utils";

type Modifier = "none" | "more-casual" | "more-formal" | "only-owned" | "cheaper" | "more-minimalist";
const MODIFIERS: { value: Modifier; label: string }[] = [
  { value: "none", label: "Closest match" },
  { value: "more-casual", label: "Make it more casual" },
  { value: "more-formal", label: "Make it more formal" },
  { value: "only-owned", label: "Use only my existing wardrobe" },
  { value: "cheaper", label: "Find a cheaper alternative" },
  { value: "more-minimalist", label: "Make it more minimalist" },
];

interface RecreateResponse {
  analysis: ReferenceAnalysis;
  modifier: Modifier;
  overallSimilarity: number;
  disclaimer: string;
  differences: string[];
  matches: { ref: ReferenceItem; similarity: number; quality: "close" | "alternative" | "missing"; note: string; item: { id: string; name: string; thumbUrl: string; isIllustration: boolean } | null }[];
  missing: { ref: ReferenceItem; label: string; links: RetailerLink[] }[];
  outfit: OutfitDTO | null;
  alternatives: OutfitDTO[];
}

const QUALITY = {
  close: { label: "Close match", icon: BadgeCheck, cls: "text-sage" },
  alternative: { label: "Alternative", icon: CircleDashed, cls: "text-clay" },
  missing: { label: "Not in your wardrobe", icon: TriangleAlert, cls: "text-rose" },
} as const;

const emptyAnalysis = (): ReferenceAnalysis => ({ aesthetic: "Reference look", styles: [], palette: [], items: [], silhouette: null, stylingTechniques: [], formality: 3, source: "manual" });

function describeRef(r: ReferenceItem) {
  return `${colorLabel(r.color).split(" /")[0]} ${r.subcategory ? midSentence(subLabel(r.subcategory).split(" /")[0]) : categoryLabel(r.category).toLowerCase()}`;
}

export function InspirationDetail({ initial }: { initial: InspirationDTO }) {
  const toast = useToast();
  const params = useSearchParams();
  const [insp, setInsp] = React.useState(initial);
  const [analysis, setAnalysis] = React.useState<ReferenceAnalysis | null>((initial.analysis as unknown as ReferenceAnalysis) ?? null);
  const [dirty, setDirty] = React.useState(false);
  const [analysing, setAnalysing] = React.useState(false);
  const [modifier, setModifier] = React.useState<Modifier>("none");
  const [result, setResult] = React.useState<RecreateResponse | null>(null);
  const [recreating, setRecreating] = React.useState(false);
  const resultRef = React.useRef<HTMLDivElement>(null);
  const style = insp.styleKey ? getStyle(insp.styleKey) : undefined;

  const analyse = React.useCallback(async () => {
    setAnalysing(true);
    try {
      const r = await api<{ inspiration: InspirationDTO; isOutfit: boolean; aiUsed: boolean }>(`/api/inspiration/${insp.id}/analyze`, { method: "POST" });
      setInsp(r.inspiration);
      setAnalysis(r.inspiration.analysis as unknown as ReferenceAnalysis);
      setDirty(false);
      if (!r.aiUsed) toast("The local vision model isn't available — colours were measured; add the items you see below.", "info");
      else if (!r.isOutfit) toast("This doesn't look like an outfit photo. Check the items below.", "info");
      else toast("Look analysed. Check the items, then recreate it.", "success");
    } catch (e) { toast((e as Error).message, "error"); } finally { setAnalysing(false); }
  }, [insp.id, toast]);

  const autoStarted = React.useRef(false); // StrictMode runs effects twice in development
  React.useEffect(() => {
    if (autoStarted.current) return;
    autoStarted.current = true;
    if (params.get("analyse") === "1") window.history.replaceState(null, "", window.location.pathname);
    if (params.get("analyse") === "1" && insp.kind === "upload" && !insp.analysis) analyse();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const editItems = (fn: (items: ReferenceItem[]) => ReferenceItem[]) => {
    setAnalysis((a) => {
      const base = a ?? emptyAnalysis();
      const items = fn(base.items);
      const palette = [...new Map(items.map((i) => [i.color, { name: i.color, hex: getColor(i.color)?.hex ?? "#888888" }])).values()];
      return { ...base, items, palette: palette.length ? palette : base.palette, source: base.source === "pixels" ? "manual" : base.source };
    });
    setDirty(true);
  };

  async function recreate(m: Modifier = modifier) {
    setModifier(m);
    setRecreating(true);
    try {
      const body: { modifier: Modifier; analysis?: ReferenceAnalysis } = { modifier: m };
      if (analysis && (dirty || !insp.styleKey)) body.analysis = analysis;
      const r = await api<RecreateResponse>(`/api/inspiration/${insp.id}/recreate`, { body });
      setResult(r);
      setDirty(false);
      if (!analysis) setAnalysis(r.analysis);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    } catch (e) { toast((e as Error).message, "error"); } finally { setRecreating(false); }
  }

  const items = analysis?.items ?? [];

  return (
    <div className="space-y-10">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10">
        {/* Reference */}
        <div className="lg:sticky lg:top-6 lg:self-start">
          {insp.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={insp.imageUrl} alt={insp.title} className="w-full rounded-[1.5rem] border border-line bg-sand-soft object-contain" />
          ) : style ? (
            <div className="rounded-[1.5rem] border border-line bg-paper p-6">
              <p className="eyebrow">Style guide</p>
              <h2 className="mt-2 font-display text-4xl">{style.label}</h2>
              <p className="mt-1 italic text-muted">{style.tagline}</p>
              <p className="mt-4 text-sm leading-relaxed text-ink-soft">{style.description}</p>
              <Palette colors={style.palette.map((c) => getColor(c)?.hex ?? "#888")} className="mt-5 max-w-xs" />
              <h3 className="eyebrow mb-2 mt-6">Key pieces</h3>
              <div className="flex flex-wrap gap-1.5">{style.keyPieces.map((k) => <Badge key={k} variant="outline">{subLabel(k)}</Badge>)}</div>
              <h3 className="eyebrow mb-2 mt-6">Rules of thumb</h3>
              <ul className="list-disc space-y-1 pl-5 text-[13.5px] text-ink-soft">{style.rules.map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-[1.5rem] border border-dashed border-line-strong bg-ivory p-8 text-center">
              <Link2 className="h-7 w-7 text-muted" />
              <p className="text-sm text-ink-soft">Saved link</p>
              {insp.sourceUrl && <a href={insp.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-sm font-medium underline underline-offset-4">{safeHost(insp.sourceUrl)} <ExternalLink className="h-3.5 w-3.5" /></a>}
              <p className="max-w-xs text-xs text-muted">Atelier can&apos;t look inside other websites. Upload a screenshot of the look to analyse it, or list the items you see on the right.</p>
            </div>
          )}
          {insp.imageUrl && insp.sourceUrl && (
            <a href={insp.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-muted hover:text-ink">Source: {safeHost(insp.sourceUrl)} <ExternalLink className="h-3 w-3" /></a>
          )}
          {insp.notes && <p className="mt-3 text-sm text-ink-soft">{insp.notes}</p>}
        </div>

        {/* Analysis */}
        <div className="min-w-0">
          {insp.kind === "upload" && (
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <Button variant={analysis ? "secondary" : "primary"} onClick={analyse} loading={analysing}>
                {!analysing && <ScanSearch className="h-4 w-4" />} {analysing ? "Analysing on this computer…" : analysis?.source === "vision" ? "Analyse again" : "Analyse this look"}
              </Button>
              {analysis?.source === "vision" && <span className="text-xs text-muted">Detected by your local AI — correct anything it got wrong.</span>}
            </div>
          )}

          {analysing && !analysis ? (
            <div className="space-y-3"><Skeleton className="h-8 w-1/2" /><Skeleton className="h-20" /><Skeleton className="h-40" /></div>
          ) : (
            <>
              {analysis && !style && (
                <section className="mb-6">
                  <h2 className="font-display text-3xl leading-tight">{analysis.aesthetic}</h2>
                  <div className="mt-2 flex flex-wrap gap-1.5">{[...new Set(analysis.styles)].map((s) => <Badge key={s} variant="outline">{styleLabel(s)}</Badge>)}</div>
                  {analysis.palette.length > 0 && <Palette colors={analysis.palette.map((p) => p.hex)} className="mt-3 max-w-[220px]" />}
                  {analysis.silhouette && <p className="mt-3 text-sm text-ink-soft"><span className="font-medium">Silhouette:</span> {analysis.silhouette}</p>}
                  {analysis.stylingTechniques.length > 0 && (
                    <ul className="mt-3 space-y-1 text-[13.5px] text-ink-soft">{[...new Set(analysis.stylingTechniques)].map((t) => <li key={t} className="flex gap-2"><Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" />{t}</li>)}</ul>
                  )}
                </section>
              )}

              {!style && (
                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="eyebrow">Items in the look</h3>
                    {dirty && <span className="text-[11px] text-clay">Unsaved changes — used when you recreate</span>}
                  </div>
                  {items.length === 0 && (
                    <p className="mb-3 text-sm text-muted">{insp.kind === "upload" && !analysis ? "Analyse the photo, or add the items you see yourself." : "No items yet — add what you see in the look."}</p>
                  )}
                  <ul className="space-y-2">
                    {items.map((it, idx) => (
                      <li key={idx} className="grid grid-cols-[1fr_1fr_auto] gap-2 rounded-2xl border border-line bg-ivory p-2 sm:grid-cols-[1fr_1.2fr_1fr_auto]">
                        <Select aria-label="Category" value={it.category} className="h-9 text-[13px]" onChange={(e) => editItems((list) => list.map((x, i) => (i === idx ? { ...x, category: e.target.value as CategoryId, subcategory: subcategoriesFor(e.target.value as CategoryId)[0]?.id ?? null } : x)))}>
                          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </Select>
                        <Select aria-label="Type" value={it.subcategory ?? ""} className="h-9 text-[13px]" onChange={(e) => editItems((list) => list.map((x, i) => (i === idx ? { ...x, subcategory: e.target.value } : x)))}>
                          {subcategoriesFor(it.category).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                        </Select>
                        <Select aria-label="Colour" value={it.color} className="col-span-2 h-9 text-[13px] sm:col-span-1" onChange={(e) => editItems((list) => list.map((x, i) => (i === idx ? { ...x, color: e.target.value, hex: getColor(e.target.value)?.hex ?? null } : x)))}>
                          {NAMED_COLORS.map((c) => <option key={c.name} value={c.name}>{c.label}</option>)}
                        </Select>
                        <Button size="icon-sm" variant="ghost" aria-label={`Remove ${describeRef(it)}`} onClick={() => editItems((list) => list.filter((_, i) => i !== idx))} className="row-start-1 col-start-3 sm:col-start-4"><X className="h-4 w-4" /></Button>
                      </li>
                    ))}
                  </ul>
                  {items.length < 12 && (
                    <Button variant="ghost" size="sm" className="mt-2" onClick={() => editItems((list) => [...list, { category: "tops", subcategory: "t-shirt", color: "white", hex: getColor("white")!.hex }])}>
                      <Plus className="h-4 w-4" /> Add an item
                    </Button>
                  )}
                </section>
              )}

              <section className="mt-8 rounded-[1.5rem] border border-line bg-paper p-4 sm:p-5">
                <h3 className="font-display text-2xl">Recreate this look</h3>
                <p className="mt-1 text-[13px] text-muted">Built from clothes you own. It&apos;s the closest combination from your wardrobe — never an exact copy.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {MODIFIERS.map((m) => <Chip key={m.value} selected={modifier === m.value} onClick={() => setModifier(m.value)}>{m.label}</Chip>)}
                </div>
                <Button className="mt-5" size="lg" onClick={() => recreate()} loading={recreating} disabled={!style && items.length === 0}>
                  {!recreating && <Sparkles className="h-4 w-4" />} {result ? "Recreate again" : "Recreate from my wardrobe"}
                </Button>
                {!style && items.length === 0 && <p className="mt-2 text-xs text-muted">Add at least one item first.</p>}
              </section>
            </>
          )}
        </div>
      </div>

      {result && <RecreateResult ref={resultRef} r={result} onModifier={(m) => recreate(m)} busy={recreating} />}
    </div>
  );
}

function RecreateResult({ r, ref, onModifier, busy }: { r: RecreateResponse; ref: React.Ref<HTMLDivElement>; onModifier: (m: Modifier) => void; busy: boolean }) {
  return (
    <section ref={ref} className="scroll-mt-6 space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Your recreation{r.modifier !== "none" && ` · ${MODIFIERS.find((m) => m.value === r.modifier)?.label}`}</p>
          <h2 className="mt-1 font-display text-4xl">{r.overallSimilarity}% similar</h2>
        </div>
        <div className="w-full sm:w-64"><Meter value={r.overallSimilarity} label={`${r.overallSimilarity}%`} /></div>
      </div>
      <Notice>{r.disclaimer}</Notice>

      <div>
        <h3 className="eyebrow mb-3">Piece by piece</h3>
        <ul className="grid gap-2 md:grid-cols-2">
          {r.matches.map((m, i) => {
            const q = QUALITY[m.quality];
            return (
              <li key={i} className="flex min-w-0 items-center gap-2 rounded-2xl border border-line bg-ivory p-3 sm:gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Swatch hex={m.ref.hex ?? getColor(m.ref.color)?.hex ?? "#888"} className="h-6 w-6 shrink-0" title={colorLabel(m.ref.color)} />
                  <span className="truncate text-[13px] text-ink-soft" title={m.ref.description ?? undefined}>{describeRef(m.ref)}</span>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-faint" aria-hidden />
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  {m.item ? (
                    <Link href={`/wardrobe/${m.item.id}`} className="flex min-w-0 items-center gap-2 hover:underline">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.item.thumbUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-[#F1ECE3] object-contain" />
                      <span className="truncate text-[13px]">{m.item.name}</span>
                    </Link>
                  ) : <span className="text-[13px] text-muted">—</span>}
                </div>
                <span className={cn("inline-flex shrink-0 items-center gap-1 text-[11px] font-medium", q.cls)} title={m.note}><q.icon className="h-3.5 w-3.5" aria-hidden /><span className="sr-only sm:not-sr-only">{q.label}</span></span>
              </li>
            );
          })}
        </ul>
      </div>

      {r.outfit ? (
        <OutfitCard outfit={r.outfit} headline="Closest outfit from your wardrobe" showWear />
      ) : (
        <Notice tone="warning">Your wardrobe doesn&apos;t have enough matching pieces to build this look yet. See what&apos;s missing below.</Notice>
      )}

      {r.differences.length > 0 && (
        <div>
          <h3 className="eyebrow mb-2">How it differs from the reference</h3>
          <ul className="space-y-1.5 text-[13.5px] text-ink-soft">{[...new Set(r.differences)].map((d) => <li key={d} className="flex gap-2"><TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" />{d}</li>)}</ul>
        </div>
      )}

      {r.missing.length > 0 && (
        <div>
          <h3 className="eyebrow mb-1">To get closer to the original</h3>
          <p className="mb-3 text-xs text-muted">Links open each retailer&apos;s own search page — we don&apos;t show prices or stock because we can&apos;t verify them.</p>
          <ul className="grid gap-3 md:grid-cols-2">
            {r.missing.map((m, i) => (
              <li key={i} className="rounded-2xl border border-line bg-ivory p-4">
                <div className="flex items-center gap-2">
                  <Swatch hex={m.ref.hex ?? getColor(m.ref.color)?.hex ?? "#888"} className="h-5 w-5" />
                  <p className="text-sm font-medium">{m.label}</p>
                </div>
                <RetailerLinks links={m.links} />
              </li>
            ))}
          </ul>
          {r.modifier !== "only-owned" && (
            <Button variant="link" size="sm" className="mt-3 h-auto whitespace-normal text-left" onClick={() => onModifier("only-owned")} disabled={busy}>Rather not buy anything? Use only my existing wardrobe</Button>
          )}
        </div>
      )}

      {r.alternatives.length > 0 && (
        <div>
          <h3 className="eyebrow mb-3">Other ways to get the look</h3>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {r.alternatives.map((o) => (
              <li key={o.id}>
                <Link href={`/outfits/${o.id}`} className="block">
                  <OutfitBoard outfit={o} compact link={false} />
                  <p className="mt-1.5 truncate text-[13px] font-medium">{o.name}</p>
                  <p className="text-[11px] text-muted">Match {o.score}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
