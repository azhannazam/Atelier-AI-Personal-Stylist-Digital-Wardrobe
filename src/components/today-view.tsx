"use client";
import { CalendarDays, Plus, RefreshCw, Shuffle, Sparkles } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { OutfitBoard } from "@/components/outfit-board";
import { OutfitCard } from "@/components/outfit-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { EmptyState, Notice, Skeleton } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { useCoords, WeatherBadge } from "@/components/weather";
import { api } from "@/lib/client";
import { OCCASIONS } from "@/lib/fashion/styles";
import type { WeatherContext } from "@/lib/fashion/types";
import type { OutfitDTO } from "@/lib/wardrobe";
import { localDate } from "@/lib/utils";

interface TodayResponse {
  date: string;
  weather: WeatherContext | null;
  occasion: string;
  planned: OutfitDTO | null;
  wornTodayOutfitId: string | null;
  worn: OutfitDTO | null;
  outfits: OutfitDTO[];
  readiness: { ready: boolean; missing: string[] };
  itemCount: number;
  ai: { text: boolean; reachable: boolean };
}

export function TodayView({ name }: { name: string }) {
  const toast = useToast();
  const { coords, checked, denied, request } = useCoords();
  const [data, setData] = React.useState<TodayResponse | null>(null);
  const [main, setMain] = React.useState<OutfitDTO | null>(null);
  const [others, setOthers] = React.useState<OutfitDTO[]>([]);
  const [occasion, setOccasion] = React.useState<string | null>(null);
  const [shown, setShown] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState<"another" | "surprise" | null>(null);
  const [locating, setLocating] = React.useState(false);
  const [wornId, setWornId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async (occ?: string | null) => {
    const params = new URLSearchParams({ date: localDate() });
    if (coords) { params.set("lat", String(coords.lat)); params.set("lon", String(coords.lon)); }
    if (occ) params.set("occasion", occ);
    try {
      setError(null);
      const r = await api<TodayResponse>(`/api/today?${params}`);
      setData(r);
      setOccasion(r.occasion);
      setWornId(r.wornTodayOutfitId);
      const first = r.worn ?? r.planned ?? r.outfits[0] ?? null;
      setMain(first);
      setOthers(r.outfits.filter((o) => o.id !== first?.id).slice(0, 2));
      setShown(r.outfits.map((o) => o.id));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [coords]);

  React.useEffect(() => { if (checked) load(occasion); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [checked, coords]);

  async function generate(mode: "best" | "surprise", replaceMain = false) {
    if (!data) return;
    setBusy(mode === "best" ? "another" : "surprise");
    try {
      const signatures = [main, ...others].filter(Boolean).map((o) => signatureOf(o!));
      const r = await api<{ outfits: OutfitDTO[] }>("/api/outfits/generate", {
        body: { occasion, weather: data.weather, mode, count: 1, excludeSignatures: [...new Set([...signatures, ...shownSignatures.current])] },
      });
      const next = r.outfits[0];
      if (!next) { toast("That's every strong combination for now — try another occasion or add more items.", "info"); return; }
      if (main && !replaceMain) setOthers((prev) => [main, ...prev.filter((o) => o.id !== next.id)].slice(0, 2));
      else setOthers((prev) => prev.filter((o) => o.id !== next.id));
      setMain(next);
      shownSignatures.current.push(signatureOf(next));
      setShown((s) => [...s, next.id]);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(null);
    }
  }
  const shownSignatures = React.useRef<string[]>([]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const dateLabel = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div>
      <header className="mb-6 flex flex-col gap-5 lg:mb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow mb-2">{dateLabel}</p>
          <h1 className="font-display text-[2.4rem] leading-[1.02] sm:text-6xl">{greeting}, {name.split(" ")[0]}.</h1>
          <p className="mt-2 text-[15px] text-muted">Here’s what to wear today.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch lg:max-w-[560px]">
          <WeatherBadge weather={data?.weather ?? null} locating={locating} denied={denied} onLocate={async () => { setLocating(true); await request(); setLocating(false); }} />
          <Select aria-label="Today's occasion" value={occasion ?? ""} onChange={(e) => { setOccasion(e.target.value); load(e.target.value); }} className="h-auto min-h-[58px] sm:w-56">
            {OCCASIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
          </Select>
        </div>
      </header>

      {error && <Notice tone="warning" className="mb-6">{error} <button className="underline" onClick={() => load(occasion)}>Retry</button></Notice>}

      {!data && !error ? (
        <div className="grid gap-6 lg:grid-cols-2"><Skeleton className="aspect-[4/4.4]" /><div className="space-y-4"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-24" /><Skeleton className="h-40" /></div></div>
      ) : data && !data.readiness.ready ? (
        <EmptyState
          icon={<Sparkles className="h-7 w-7" strokeWidth={1.5} />}
          title={data.itemCount ? "Almost there" : "Let’s build your first outfit"}
          description={data.itemCount
            ? `Your stylist needs ${data.readiness.missing.join(" and ")} (confirmed in your wardrobe) to put an outfit together.`
            : "Add a few pieces from your wardrobe — at least one top, one bottom and a pair of shoes — and your daily outfit will appear here."}
          action={<div className="flex flex-col items-center gap-3 sm:flex-row"><Link href="/wardrobe/add" className={buttonVariants({ size: "lg" })}><Plus className="h-4 w-4" /> Add clothes</Link><Link href="/wardrobe" className={buttonVariants({ variant: "ghost" })}>Review my wardrobe</Link></div>}
        />
      ) : data && main ? (
        <>
          <OutfitCard
            key={main.id}
            outfit={main}
            headline={wornId === main.id ? "You’re wearing this today" : data.planned && main.id === data.planned.id ? "Planned for today" : "Today’s recommendation"}
            autoEnhance={data.ai.text}
            wornToday={wornId === main.id}
            onWorn={() => setWornId(main.id)}
            onChange={(o) => setMain(o)}
            onDislike={() => generate("best", true)}
          />
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button size="lg" variant="outline" onClick={() => generate("best")} loading={busy === "another"} disabled={!!busy}>
              {busy !== "another" && <RefreshCw className="h-4 w-4" />} Generate Another Outfit
            </Button>
            <Button size="lg" variant="secondary" onClick={() => generate("surprise")} loading={busy === "surprise"} disabled={!!busy}>
              {busy !== "surprise" && <Shuffle className="h-4 w-4" />} Surprise Me
            </Button>
          </div>
          {others.length > 0 && (
            <section className="mt-12">
              <h2 className="font-display mb-4 text-3xl">Other options for today</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                {others.map((o) => (
                  <button key={o.id} onClick={() => { setOthers((prev) => [main, ...prev.filter((x) => x.id !== o.id)].slice(0, 2)); setMain(o); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="group rounded-[1.5rem] border border-line bg-paper p-3 text-left transition hover:shadow-[var(--shadow-lift)]">
                    <OutfitBoard outfit={o} compact link={false} />
                    <div className="flex items-center justify-between px-1 pt-3">
                      <p className="font-display text-xl">{o.name}</p>
                      <span className="text-xs text-muted">Match {o.score}</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
          <div className="mt-10 flex justify-center">
            <Link href="/planner" className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink"><CalendarDays className="h-4 w-4" /> Plan the rest of your week</Link>
          </div>
        </>
      ) : data ? (
        <EmptyState title="No outfit found" description="Your stylist couldn't find a combination for this occasion. Try another occasion or add more items." />
      ) : null}
    </div>
  );
}

function signatureOf(o: OutfitDTO) {
  return o.items.map((i) => i.id).sort().join("+");
}
