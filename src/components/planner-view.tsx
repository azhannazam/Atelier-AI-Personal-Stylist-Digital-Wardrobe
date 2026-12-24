"use client";
import { Bookmark, CalendarRange, Check, ChevronLeft, ChevronRight, CloudRain, Eye, RefreshCw, Sparkles, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { OutfitBoard } from "@/components/outfit-board";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/input";
import { EmptyState, Notice, Skeleton, Tabs } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { useCoords } from "@/components/weather";
import { api } from "@/lib/client";
import { occasionLabel } from "@/lib/fashion/labels";
import { OCCASIONS } from "@/lib/fashion/styles";
import type { WeatherContext } from "@/lib/fashion/types";
import { addDays, cn, localDate, mondayOf } from "@/lib/utils";
import type { OutfitDTO } from "@/lib/wardrobe";

interface Day {
  date: string;
  weather: WeatherContext | null;
  entry: { id: string; occasion: string; worn: boolean; notes: string | null; outfit: OutfitDTO | null } | null;
}
interface WeekResponse { start: string; days: Day[] }
interface HistoryEntry { id: string; wornOn: string; source: string; outfit: OutfitDTO }

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function parseLocal(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function fmtShort(s: string) {
  return parseLocal(s).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
function weekLabel(start: string) {
  const a = parseLocal(start), b = addDays(a, 6);
  const sameMonth = a.getMonth() === b.getMonth();
  return `${a.toLocaleDateString("en-GB", { day: "numeric", ...(sameMonth ? {} : { month: "short" }) })} – ${b.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
}

export function PlannerView({ defaultOccasion }: { defaultOccasion: string }) {
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const { coords } = useCoords();
  const tab = params.get("tab") === "history" ? "history" : "week";
  const initialStart = React.useMemo(() => {
    const w = params.get("week");
    return w && /^\d{4}-\d{2}-\d{2}$/.test(w) ? localDate(mondayOf(parseLocal(w))) : localDate(mondayOf());
  }, [params]);
  const [start, setStart] = React.useState(initialStart);
  const [data, setData] = React.useState<WeekResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<Record<string, string>>({});
  const [weekBusy, setWeekBusy] = React.useState(false);
  const [confirmWeek, setConfirmWeek] = React.useState(false);
  const [pickFor, setPickFor] = React.useState<string | null>(null);
  const today = localDate();

  const coordParams = React.useCallback(() => (coords ? { lat: coords.lat, lon: coords.lon } : {}), [coords]);

  // Only the newest request may update state (earlier ones can finish later, e.g. before geolocation resolved).
  const seq = React.useRef(0);
  const load = React.useCallback(async () => {
    const q = new URLSearchParams({ start });
    if (coords) { q.set("lat", String(coords.lat)); q.set("lon", String(coords.lon)); }
    const mine = ++seq.current;
    try {
      setError(null);
      const r = await api<WeekResponse>(`/api/planner?${q}`);
      if (mine === seq.current) setData(r);
    } catch (e) {
      if (mine === seq.current) setError((e as Error).message);
    }
  }, [start, coords]);

  React.useEffect(() => { if (tab === "week") load(); }, [load, tab]);

  const setTab = (t: "week" | "history") => router.replace(t === "history" ? `/planner?tab=history&week=${start}` : `/planner?week=${start}`, { scroll: false });
  const goToWeek = (next: string) => {
    setData(null);
    setStart(next);
    window.history.replaceState(null, "", next === localDate(mondayOf()) ? "/planner" : `/planner?week=${next}`);
  };
  const shiftWeek = (n: number) => goToWeek(localDate(addDays(parseLocal(start), n * 7)));

  const withBusy = async (date: string, kind: string, fn: () => Promise<void>) => {
    setBusy((b) => ({ ...b, [date]: kind }));
    try { await fn(); } catch (e) { toast((e as Error).message, "error"); } finally {
      setBusy((b) => { const c = { ...b }; delete c[date]; return c; });
    }
  };

  const generateDay = (d: Day, occasion?: string) => withBusy(d.date, "generate", async () => {
    const occ = occasion ?? d.entry?.occasion ?? defaultOccasion;
    await api("/api/planner/generate", { method: "POST", body: { date: d.date, occasion: occ, ...coordParams() } });
    await load();
  });

  const changeOccasion = (d: Day, occasion: string) => {
    if (d.entry?.outfit && !d.entry.worn) return generateDay(d, occasion);
    return withBusy(d.date, "occasion", async () => {
      await api("/api/planner", { method: "POST", body: { date: d.date, occasion } });
      await load();
    });
  };

  const toggleWorn = (d: Day) => withBusy(d.date, "worn", async () => {
    const worn = !d.entry?.worn;
    await api(`/api/planner/${d.date}`, { method: "PATCH", body: { worn, today: localDate() } });
    toast(worn ? "Marked as worn — we'll avoid repeating it too soon." : "Unmarked as worn.", "success");
    await load();
  });

  const clearDay = (d: Day) => withBusy(d.date, "clear", async () => {
    await api(`/api/planner/${d.date}`, { method: "DELETE" });
    await load();
  });

  const generateWeek = async (overwrite: boolean) => {
    setConfirmWeek(false);
    setWeekBusy(true);
    try {
      const r = await api<{ days: { skipped?: boolean; outfitId: string | null }[]; distinctOutfits: number }>("/api/planner/week", { method: "POST", body: { weekStart: start, overwrite, ...coordParams() } });
      const made = r.days.filter((x) => !x.skipped && x.outfitId).length;
      const missing = r.days.filter((x) => !x.skipped && !x.outfitId).length;
      toast(made ? `Planned ${made} day${made === 1 ? "" : "s"}${missing ? ` · ${missing} couldn't be filled` : ""}.` : "Every day already had an outfit.", made ? "success" : "info");
      await load();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setWeekBusy(false);
    }
  };

  const onPlanWeek = () => {
    const anyPlanned = data?.days.some((d) => d.entry?.outfit);
    if (anyPlanned) setConfirmWeek(true); else generateWeek(false);
  };

  const pickSaved = (outfit: OutfitDTO) => {
    const date = pickFor!;
    const d = data?.days.find((x) => x.date === date);
    setPickFor(null);
    withBusy(date, "generate", async () => {
      await api("/api/planner", { method: "POST", body: { date, outfitId: outfit.id, occasion: d?.entry?.occasion ?? outfit.occasion ?? defaultOccasion } });
      toast(`${outfit.name} planned for ${DAY_NAMES[(parseLocal(date).getDay() + 6) % 7]}.`, "success");
      await load();
    });
  };

  const planned = data?.days.filter((d) => d.entry?.outfit).length ?? 0;
  const repeats = React.useMemo(() => repeatedItems(data?.days ?? []), [data]);

  return (
    <>
      <Tabs tabs={[{ value: "week", label: "Week plan" }, { value: "history", label: "Outfit history" }]} value={tab} onChange={setTab} className="mb-6" />

      {tab === "history" ? <HistoryList /> : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-full border border-line bg-ivory p-1">
              <Button variant="ghost" size="icon-sm" aria-label="Previous week" onClick={() => shiftWeek(-1)}><ChevronLeft className="h-4 w-4" /></Button>
              <span className="min-w-[10.5rem] px-1 text-center text-[13px] font-medium tabular-nums">{weekLabel(start)}</span>
              <Button variant="ghost" size="icon-sm" aria-label="Next week" onClick={() => shiftWeek(1)}><ChevronRight className="h-4 w-4" /></Button>
            </div>
            {start !== localDate(mondayOf()) && <Button variant="link" size="sm" onClick={() => goToWeek(localDate(mondayOf()))}>This week</Button>}
            <div className="ml-auto flex items-center gap-3">
              {data && <span className="hidden text-xs text-muted sm:inline">{planned}/7 days planned</span>}
              <Button onClick={onPlanWeek} loading={weekBusy} disabled={!data}><CalendarRange className="h-4 w-4" /> {weekBusy ? "Planning your week…" : "Plan the whole week"}</Button>
            </div>
          </div>

          {repeats.length > 0 && (
            <Notice tone="warning" className="mb-4">
              Repeated on back-to-back days: {repeats.join(", ")}. Regenerate one of those days if you&apos;d like more variety.
            </Notice>
          )}

          {error && <Notice tone="warning" className="mb-4">{error} <button className="ml-1 underline" onClick={load}>Retry</button></Notice>}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {!data ? Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-[26rem] rounded-[1.5rem]" />) : data.days.map((d, i) => (
              <DayCard
                key={d.date}
                day={d}
                name={DAY_NAMES[i]}
                isToday={d.date === today}
                isPast={d.date < today}
                isFuture={d.date > today}
                busy={busy[d.date]}
                defaultOccasion={defaultOccasion}
                onGenerate={() => generateDay(d)}
                onOccasion={(o) => changeOccasion(d, o)}
                onWorn={() => toggleWorn(d)}
                onClear={() => clearDay(d)}
                onPick={() => setPickFor(d.date)}
              />
            ))}
          </div>
          <p className="mt-6 text-xs leading-relaxed text-faint">
            The planner avoids repeating the same pieces on nearby days and skips outfits you wore recently. Weather uses the daily forecast
            (Open-Meteo, up to 16 days ahead) for your location; days beyond the forecast are planned without weather.
          </p>
        </>
      )}

      <Dialog open={confirmWeek} onClose={() => setConfirmWeek(false)} title="Plan the whole week" description="Some days already have an outfit.">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button onClick={() => generateWeek(false)}>Fill only empty days</Button>
          <Button variant="secondary" onClick={() => generateWeek(true)}>Replace every day</Button>
        </div>
        <p className="mt-3 text-xs text-muted">Days you&apos;ve already marked as worn keep their history either way.</p>
      </Dialog>

      <SavedPicker open={!!pickFor} onClose={() => setPickFor(null)} onPick={pickSaved} />
    </>
  );
}

/** Item names that appear on two consecutive planned days. */
function repeatedItems(days: Day[]) {
  const names = new Set<string>();
  for (let i = 1; i < days.length; i++) {
    const a = days[i - 1].entry?.outfit, b = days[i].entry?.outfit;
    if (!a || !b) continue;
    const ids = new Set(a.items.filter((x) => ["top", "bottom", "outerwear"].includes(x.role)).map((x) => x.id));
    for (const it of b.items) if (ids.has(it.id)) names.add(it.name);
  }
  return [...names];
}

function DayCard({ day, name, isToday, isPast, isFuture, busy, defaultOccasion, onGenerate, onOccasion, onWorn, onClear, onPick }: {
  day: Day; name: string; isToday: boolean; isPast: boolean; isFuture: boolean; busy?: string; defaultOccasion: string;
  onGenerate: () => void; onOccasion: (o: string) => void; onWorn: () => void; onClear: () => void; onPick: () => void;
}) {
  const e = day.entry;
  const o = e?.outfit ?? null;
  const w = day.weather;
  return (
    <section className={cn("flex flex-col rounded-[1.5rem] border bg-paper p-4 transition-colors", isToday ? "border-ink/40 shadow-[var(--shadow-soft)]" : "border-line", isPast && !e?.worn && "opacity-80")} aria-label={`${name} ${day.date}`}>
      <header className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-xl leading-none">{name}</h2>
          <p className="mt-1 text-xs text-muted">{fmtShort(day.date)}{isToday && " · Today"}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          {e?.worn && <Badge variant="success"><Check className="h-3 w-3" /> Worn</Badge>}
          {w && (
            <span className="inline-flex items-center gap-1 text-xs tabular-nums text-muted" title={`${w.description ?? ""}${w.precipitationProbability !== undefined ? ` · ${w.precipitationProbability}% chance of rain` : ""}`}>
              {w.precipitationProbability !== undefined && w.precipitationProbability >= 50 && <CloudRain className="h-3.5 w-3.5" aria-label="Rain likely" />}
              {w.high !== undefined ? `${w.high}° / ${w.low}°` : `${Math.round(w.temperatureC)}°`}
            </span>
          )}
        </div>
      </header>

      <Select aria-label={`Occasion for ${name}`} value={e?.occasion ?? defaultOccasion} disabled={!!busy || e?.worn} onChange={(ev) => onOccasion(ev.target.value)} className="mb-3 h-9 text-[13px]">
        {OCCASIONS.map((oc) => <option key={oc.key} value={oc.key}>{oc.label}</option>)}
      </Select>

      <div className="relative flex-1">
        {busy === "generate" ? (
          <Skeleton className="aspect-[4/3.6] w-full rounded-2xl" />
        ) : o ? (
          <Link href={`/outfits/${o.id}`} className="block" aria-label={`View ${o.name}`}>
            <OutfitBoard outfit={o} compact link={false} />
          </Link>
        ) : (
          <div className="flex aspect-[4/3.6] flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong/70 bg-ivory/60 px-4 text-center">
            <p className="text-[13px] text-muted">{e ? occasionLabel(e.occasion) : "Nothing planned"}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={onGenerate} disabled={!!busy}><Sparkles className="h-3.5 w-3.5" /> Generate</Button>
              <Button size="sm" variant="secondary" onClick={onPick} disabled={!!busy}><Bookmark className="h-3.5 w-3.5" /> Saved</Button>
            </div>
          </div>
        )}
      </div>

      {o && (
        <>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <Link href={`/outfits/${o.id}`} className="truncate font-display text-[17px] hover:underline">{o.name}</Link>
            <span className="shrink-0 text-[11px] tabular-nums text-muted">Match {o.score}</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {!e?.worn && <Button size="sm" variant="secondary" onClick={onGenerate} disabled={!!busy} title="Generate a different outfit for this day"><RefreshCw className={cn("h-3.5 w-3.5", busy === "generate" && "animate-spin")} /> Swap</Button>}
            {!e?.worn && <Button size="icon-sm" variant="ghost" onClick={onPick} disabled={!!busy} aria-label="Choose from saved outfits" title="Choose from saved outfits"><Bookmark className="h-4 w-4" /></Button>}
            <Link href={`/outfits/${o.id}`} className={buttonVariants({ size: "icon-sm", variant: "ghost" })} aria-label="View outfit" title="View outfit"><Eye className="h-4 w-4" /></Link>
            {!isFuture && (
              <Button size="sm" variant={e?.worn ? "ghost" : "primary"} onClick={onWorn} disabled={!!busy} className="ml-auto">
                {e?.worn ? <><Undo2 className="h-3.5 w-3.5" /> Undo</> : <><Check className="h-3.5 w-3.5" /> Wore it</>}
              </Button>
            )}
            {!e?.worn && <Button size="icon-sm" variant="ghost" onClick={onClear} disabled={!!busy} aria-label={`Clear ${name}`} title="Clear this day" className={cn(isFuture && "ml-auto")}><Trash2 className="h-4 w-4" /></Button>}
          </div>
        </>
      )}
    </section>
  );
}

function SavedPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (o: OutfitDTO) => void }) {
  const [outfits, setOutfits] = React.useState<OutfitDTO[] | null>(null);
  React.useEffect(() => {
    if (!open) return;
    setOutfits(null);
    api<{ outfits: OutfitDTO[] }>("/api/outfits?saved=1").then((r) => setOutfits(r.outfits)).catch(() => setOutfits([]));
  }, [open]);
  return (
    <Dialog open={open} onClose={onClose} title="Choose a saved outfit" description="Outfits you've saved from the stylist." wide>
      {!outfits ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="aspect-square rounded-2xl" />)}</div>
      ) : outfits.length === 0 ? (
        <EmptyState title="No saved outfits yet" description="Save outfits you like from Today or the AI Stylist, then plan them here." action={<Link href="/stylist" className={buttonVariants({ size: "sm" })}>Open the stylist</Link>} />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {outfits.map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => onPick(o)} className="block w-full rounded-2xl text-left outline-offset-2 hover:opacity-90">
                <OutfitBoard outfit={o} compact link={false} />
                <div className="mt-1.5 truncate text-[13px] font-medium">{o.name}</div>
                <div className="text-[11px] text-muted">{occasionLabel(o.occasion)}</div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

function HistoryList() {
  const [rows, setRows] = React.useState<HistoryEntry[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  React.useEffect(() => {
    api<{ history: HistoryEntry[] }>("/api/history").then((r) => setRows(r.history)).catch((e) => setError((e as Error).message));
  }, []);
  if (error) return <Notice tone="warning">{error}</Notice>;
  if (!rows) return <div className="space-y-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>;
  if (rows.length === 0) {
    return <EmptyState icon={<CalendarRange className="h-6 w-6" />} title="No outfits worn yet" description={'Tap "Wore it" in the planner or "Wear today" on the home page. Your history helps the stylist avoid repeats and spot underused pieces.'} />;
  }
  const byMonth = new Map<string, HistoryEntry[]>();
  for (const r of rows) {
    const k = parseLocal(r.wornOn).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    byMonth.set(k, [...(byMonth.get(k) ?? []), r]);
  }
  return (
    <div className="space-y-8">
      {[...byMonth.entries()].map(([month, list]) => (
        <section key={month}>
          <h2 className="eyebrow mb-3">{month}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((h) => (
              <li key={h.id}>
                <Link href={`/outfits/${h.outfit.id}`} className="flex gap-3 rounded-2xl border border-line bg-ivory p-3 hover:border-line-strong">
                  <OutfitBoard outfit={h.outfit} compact link={false} sampleBadge={false} className="w-28 shrink-0" />
                  <div className="min-w-0 py-1">
                    <p className="text-xs text-muted">{parseLocal(h.wornOn).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</p>
                    <p className="mt-0.5 line-clamp-2 font-display text-[17px] leading-tight">{h.outfit.name}</p>
                    <p className="mt-1 text-[11px] text-muted">{occasionLabel(h.outfit.occasion)} · {h.outfit.items.length} pieces</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
