"use client";
import { Plus, RefreshCw, Shuffle, Sparkles } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { OutfitBoard } from "@/components/outfit-board";
import { OutfitCard } from "@/components/outfit-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip";
import { Field, Select } from "@/components/ui/input";
import { EmptyState, Notice, Skeleton, Tabs } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { useCoords } from "@/components/weather";
import { api } from "@/lib/client";
import { NAMED_COLORS } from "@/lib/fashion/colors";
import { formalityLabel } from "@/lib/fashion/labels";
import { OCCASIONS, STYLES } from "@/lib/fashion/styles";
import type { WeatherContext } from "@/lib/fashion/types";
import type { ItemDTO, OutfitDTO } from "@/lib/wardrobe";

interface GenResponse { outfits: OutfitDTO[]; readiness: { ready: boolean; missing: string[] }; itemCount: number; ai: { text: boolean } }

export function StylistView({ items, defaultOccasion, profileStyles }: { items: Pick<ItemDTO, "id" | "name" | "categoryId">[]; defaultOccasion: string; profileStyles: string[] }) {
  const toast = useToast();
  const params = useSearchParams();
  const { coords, request } = useCoords();
  const [tab, setTab] = React.useState<"create" | "saved">(params.get("tab") === "saved" ? "saved" : "create");
  const [occasion, setOccasion] = React.useState(() => { const q = params.get("occasion"); return q && OCCASIONS.some((o) => o.key === q) ? q : defaultOccasion; });
  const [styles, setStyles] = React.useState<string[]>(() => { const q = params.get("style"); return q && STYLES.some((s) => s.key === q) ? [q] : profileStyles.slice(0, 2); });
  const [colors, setColors] = React.useState<string[]>([]);
  const [comfort, setComfort] = React.useState<number | null>(null);
  const [formality, setFormality] = React.useState<number | null>(null);
  const [include, setInclude] = React.useState(() => { const q = params.get("include"); return q && items.some((i) => i.id === q) ? q : ""; });
  const [useWeather, setUseWeather] = React.useState(true);
  const [weather, setWeather] = React.useState<WeatherContext | null>(null);
  const [results, setResults] = React.useState<OutfitDTO[]>([]);
  const [meta, setMeta] = React.useState<GenResponse | null>(null);
  const [loading, setLoading] = React.useState<"best" | "surprise" | "more" | null>(null);
  const [saved, setSaved] = React.useState<OutfitDTO[] | null>(null);
  const shown = React.useRef<string[]>([]);
  const resultsRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const q = coords ? `?lat=${coords.lat}&lon=${coords.lon}` : "";
    api<{ weather: WeatherContext | null }>(`/api/weather${q}`).then((r) => setWeather(r.weather)).catch(() => setWeather(null));
  }, [coords]);

  React.useEffect(() => {
    if (tab === "saved") api<{ outfits: OutfitDTO[] }>("/api/outfits?saved=1").then((r) => setSaved(r.outfits)).catch((e) => toast(e.message, "error"));
  }, [tab, toast]);

  async function generate(mode: "best" | "surprise", more = false) {
    setLoading(more ? "more" : mode);
    try {
      if (!more) shown.current = [];
      const r = await api<GenResponse>("/api/outfits/generate", {
        body: {
          occasion: occasion || null, styles, colors, mode, count: more ? 2 : 3,
          mustInclude: include ? [include] : [], comfort: comfort ?? undefined, formality,
          weather: useWeather ? weather : null, excludeSignatures: shown.current,
        },
      });
      setMeta(r);
      shown.current.push(...r.outfits.map((o) => o.items.map((i) => i.id).sort().join("+")));
      setResults((prev) => (more ? [...prev, ...r.outfits] : r.outfits));
      if (more && !r.outfits.length) toast("No more strong combinations for these settings — try changing the style or occasion.", "info");
      if (!more) setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setLoading(null);
    }
  }

  const colorOptions = NAMED_COLORS.filter((c) => !["silver", "gold"].includes(c.name)).map((c) => ({ value: c.name, label: c.label.split(" /")[0], swatch: c.hex }));

  return (
    <div>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "create", label: "Create outfits" }, { value: "saved", label: "Saved outfits" }]} className="mb-6" />

      {tab === "create" ? (
        <>
          {items.length === 0 && (
            <Notice tone="warning" className="mb-6">Your wardrobe has no confirmed items yet. <Link href="/wardrobe/add" className="underline">Add clothes</Link> or review pending items first.</Notice>
          )}
          <div className="rounded-[var(--radius-card)] border border-line bg-paper p-5 sm:p-7">
            <div className="grid gap-6 lg:grid-cols-3">
              <Field label="Occasion" htmlFor="occasion">
                <Select id="occasion" value={occasion} onChange={(e) => setOccasion(e.target.value)}>
                  <option value="">Any occasion</option>
                  {OCCASIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
                </Select>
              </Field>
              <Field label="Must include" htmlFor="include" hint="Build every outfit around one piece.">
                <Select id="include" value={include} onChange={(e) => setInclude(e.target.value)}>
                  <option value="">No particular item</option>
                  {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                </Select>
              </Field>
              <Field label="Formality" htmlFor="formality">
                <Select id="formality" value={formality ?? ""} onChange={(e) => setFormality(e.target.value ? Number(e.target.value) : null)}>
                  <option value="">Match the occasion</option>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{formalityLabel(n)}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Styles (up to 3)" className="mt-6">
              <ChipGroup options={STYLES.map((s) => ({ value: s.key, label: s.label }))} value={styles} onChange={setStyles} max={3} />
            </Field>
            <Field label="Colours to feature (optional)" className="mt-6">
              <ChipGroup options={colorOptions} value={colors} onChange={setColors} max={4} />
            </Field>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <Field label={`Comfort: ${comfort ? ["", "Style first", "Lean style", "Balanced", "Lean comfort", "Comfort first"][comfort] : "From my profile"}`} htmlFor="comfort">
                <input id="comfort" type="range" min={1} max={5} value={comfort ?? 3} onChange={(e) => setComfort(Number(e.target.value))} className="w-full accent-ink" />
              </Field>
              <div>
                <p className="mb-1.5 text-[13px] font-medium text-ink-soft">Weather</p>
                {weather ? (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="accent-ink" checked={useWeather} onChange={(e) => setUseWeather(e.target.checked)} />
                    Dress for {Math.round(weather.temperatureC)}°C, {weather.description?.toLowerCase()}
                  </label>
                ) : (
                  <div className="text-sm text-muted">
                    Not set — outfits ignore the weather.{" "}
                    <button type="button" onClick={() => request()} className="text-ink underline underline-offset-4">Use my location</button>
                    <span className="block text-xs">Or set a city in your profile.</span>
                  </div>
                )}
              </div>
            </div>
            <div className="mt-8 flex flex-col gap-2 sm:flex-row">
              <Button size="lg" onClick={() => generate("best")} loading={loading === "best"} disabled={!!loading}>{loading !== "best" && <Sparkles className="h-4 w-4" />} Generate outfits</Button>
              <Button size="lg" variant="secondary" onClick={() => generate("surprise")} loading={loading === "surprise"} disabled={!!loading}>{loading !== "surprise" && <Shuffle className="h-4 w-4" />} Surprise me</Button>
            </div>
          </div>

          <div ref={resultsRef} className="scroll-mt-6">
            {meta && !meta.readiness.ready ? (
              <div className="mt-8"><EmptyState title="Not enough confirmed items" description={`Add ${meta.readiness.missing.join(" and ")} to your wardrobe to generate outfits.`} action={<Link href="/wardrobe/add" className={buttonVariants()}><Plus className="h-4 w-4" /> Add clothes</Link>} /></div>
            ) : results.length > 0 ? (
              <div className="mt-10 space-y-8">
                {results.map((o, idx) => (
                  <OutfitCard key={o.id} outfit={o} headline={`Option ${idx + 1}`} autoEnhance={idx === 0 && !!meta?.ai.text} showWear onChange={(n) => setResults((prev) => prev.map((x) => (x.id === o.id ? n : x)))} onDislike={(d) => setResults((prev) => prev.filter((x) => x.id !== d.id))} />
                ))}
                <div className="flex justify-center">
                  <Button variant="outline" size="lg" onClick={() => generate("best", true)} loading={loading === "more"} disabled={!!loading}>{loading !== "more" && <RefreshCw className="h-4 w-4" />} Show more combinations</Button>
                </div>
              </div>
            ) : meta ? (
              <div className="mt-8"><EmptyState title="No combinations found" description="Try fewer constraints — remove the must-include item, colours or formality." /></div>
            ) : null}
          </div>
        </>
      ) : saved === null ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="aspect-[4/4.6]" />)}</div>
      ) : saved.length === 0 ? (
        <EmptyState title="No saved outfits yet" description="Tap Save on any outfit you love — it'll live here, ready to wear or plan." action={<Button onClick={() => setTab("create")}>Create outfits</Button>} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {saved.map((o) => (
            <Link key={o.id} href={`/outfits/${o.id}`} className="group rounded-[1.5rem] border border-line bg-paper p-3 transition hover:shadow-[var(--shadow-lift)]">
              <OutfitBoard outfit={o} compact link={false} />
              <div className="px-1 pt-3">
                <p className="font-display text-xl leading-tight">{o.name}</p>
                <p className="mt-0.5 text-xs text-muted">Match {o.score} · {o.items.length} pieces</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
