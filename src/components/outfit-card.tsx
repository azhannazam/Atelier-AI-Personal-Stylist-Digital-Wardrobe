"use client";
import { Bookmark, BookmarkCheck, ChevronDown, Cpu, Lightbulb, Repeat, Shirt, Sparkles, ThumbsDown, ThumbsUp, TriangleAlert, Wand2 } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { OutfitBoard } from "@/components/outfit-board";
import { ReplaceDialog } from "@/components/replace-dialog";
import { Palette } from "@/components/swatch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api, ClientError } from "@/lib/client";
import { occasionLabel, styleLabel } from "@/lib/fashion/labels";
import type { OutfitDTO } from "@/lib/wardrobe";
import { cn, localDate } from "@/lib/utils";

const GOALS = [
  { goal: "better", label: "Improve this outfit" },
  { goal: "more-formal", label: "Make it more formal" },
  { goal: "more-casual", label: "Make it more casual" },
  { goal: "more-expensive", label: "Make it look more expensive" },
  { goal: "more-minimalist", label: "Make it more minimalist" },
  { goal: "more-colourful", label: "Add more colour" },
] as const;

export function OutfitCard({ outfit, onChange, onDislike, autoEnhance, showWear = true, wornToday, onWorn, className, headline }: {
  outfit: OutfitDTO;
  onChange?: (o: OutfitDTO) => void;
  /** called after a dislike is recorded so the parent can replace or hide the card */
  onDislike?: (o: OutfitDTO) => void;
  autoEnhance?: boolean;
  showWear?: boolean;
  wornToday?: boolean;
  onWorn?: () => void;
  className?: string;
  headline?: string;
}) {
  const toast = useToast();
  const [o, setO] = React.useState(outfit);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [replaceOpen, setReplaceOpen] = React.useState(false);
  const [improveOpen, setImproveOpen] = React.useState(false);
  const [aiState, setAiState] = React.useState<"idle" | "loading" | "unavailable">("idle");
  const [lastChanges, setLastChanges] = React.useState<string[] | null>(null);
  React.useEffect(() => setO(outfit), [outfit]);
  // The id this card currently shows — async results for any other id are discarded.
  const currentId = React.useRef(o.id);
  currentId.current = o.id;
  const mounted = React.useRef(true);
  React.useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const update = React.useCallback((next: OutfitDTO) => { setO(next); onChange?.(next); }, [onChange]);

  const enhance = React.useCallback(async (silent = false) => {
    const requestedId = o.id;
    setAiState("loading");
    try {
      const r = await api<{ outfit: OutfitDTO }>(`/api/outfits/${requestedId}/enhance`, { method: "POST" });
      if (!mounted.current || currentId.current !== requestedId) return; // card moved on — stale result
      update(r.outfit);
      setAiState("idle");
    } catch (e) {
      if (!mounted.current || currentId.current !== requestedId) return;
      setAiState(e instanceof ClientError && e.code === "ai_unavailable" ? "unavailable" : "idle");
      if (!silent) toast((e as Error).message, "error");
    }
  }, [o.id, toast, update]);

  React.useEffect(() => {
    if (autoEnhance && !o.source.includes("llm")) enhance(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoEnhance, o.id]);

  async function feedback(type: "like" | "dislike" | "save" | "unsave") {
    setBusy(type);
    try {
      const r = await api<{ outfit: OutfitDTO }>(`/api/outfits/${o.id}/feedback`, { body: { type } });
      update(r.outfit);
      if (type === "save") toast("Saved to your outfits.", "success");
      if (type === "dislike" && r.outfit.rating === -1) {
        toast(onDislike ? "Got it — here's something different. You'll see fewer combinations like this." : "Got it — you'll see fewer combinations like this.", "info");
        onDislike?.(r.outfit);
      }
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(null); }
  }

  async function improve(goal: string) {
    setImproveOpen(false);
    setBusy("improve");
    try {
      const r = await api<{ outfit: OutfitDTO; changes: string[]; message?: string }>(`/api/outfits/${o.id}/improve`, { body: { goal } });
      if (!r.changes.length) toast(r.message ?? "No better version found.", "info");
      else { update(r.outfit); setLastChanges(r.changes); setAiState("idle"); }
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(null); }
  }

  async function swap(replaceId: string, withId?: string) {
    setBusy("swap");
    try {
      const r = await api<{ outfit: OutfitDTO }>(`/api/outfits/${o.id}/swap`, { body: { replaceId, withId } });
      update(r.outfit);
      setLastChanges(null);
      setAiState("idle");
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(null); }
  }

  async function wear() {
    setBusy("wear");
    try {
      await api(`/api/outfits/${o.id}/wear`, { body: { date: localDate(), source: "today" } });
      toast("Enjoy your day! Logged in your outfit history.", "success");
      onWorn?.();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(null); }
  }

  const aiWritten = o.source.includes("llm");

  return (
    <article className={cn("grid animate-fade-up gap-6 rounded-[1.75rem] border border-line bg-paper p-3 shadow-[var(--shadow-soft)] sm:p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-8 lg:p-5", className)}>
      <div className="lg:sticky lg:top-6 lg:self-start">
        <OutfitBoard outfit={o} />
      </div>

      <div className="flex min-w-0 flex-col px-2 pb-2 sm:px-1 lg:py-2 lg:pr-3">
        {headline && <p className="eyebrow mb-2 !text-clay">{headline}</p>}
        <div className="flex flex-wrap items-center gap-1.5">
          {[...new Set(o.styles)].map((s) => <Badge key={s} variant="outline">{styleLabel(s)}</Badge>)}
          {o.occasion && <Badge variant="outline">{occasionLabel(o.occasion)}</Badge>}
          <Badge variant="dark" title="Compatibility score from the styling engine (colour, proportion, formality, weather, occasion…)">Match {o.score}</Badge>
        </div>
        <h2 className="font-display mt-3 text-[2rem] leading-[1.05] sm:text-[2.4rem]">{o.name}</h2>
        <Palette colors={o.palette} className="mt-4 max-w-[220px]" />

        <div className="mt-5">
          <p className="text-[15px] leading-relaxed text-ink-soft">{o.explanation}</p>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-faint">
            <Cpu className="h-3 w-3" />
            {aiState === "loading" ? "Your local AI stylist is writing notes…" : aiWritten ? "Notes written by your local AI stylist from the engine’s analysis" : "Explanation from the rule-based styling engine"}
            {!aiWritten && aiState !== "loading" && aiState !== "unavailable" && (
              <button onClick={() => enhance(false)} className="ml-1 text-ink underline-offset-2 hover:underline">Ask AI stylist</button>
            )}
          </p>
        </div>

        {lastChanges && lastChanges.length > 0 && (
          <div className="mt-4 rounded-2xl border border-sage/25 bg-sage/[0.07] p-3 text-[13px]">
            <p className="font-medium text-sage">What changed</p>
            <ul className="mt-1 list-disc pl-5 text-ink-soft">{lastChanges.map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
        )}

        {o.reasons.length > 0 && (
          <section className="mt-6">
            <h3 className="eyebrow mb-2.5">Why it works</h3>
            <ul className="space-y-2 text-[13.5px] leading-relaxed text-ink-soft">
              {o.reasons.slice(0, 4).map((r) => <li key={r} className="flex gap-2"><Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" />{r}</li>)}
            </ul>
          </section>
        )}

        {o.warnings.length > 0 && (
          <ul className="mt-4 space-y-1.5 text-[13px] text-ink-soft">
            {o.warnings.slice(0, 3).map((w) => <li key={w} className="flex gap-2"><TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" />{w}</li>)}
          </ul>
        )}

        {o.tips.length > 0 && (
          <section className="mt-6">
            <h3 className="eyebrow mb-2.5">Styling tips</h3>
            <ul className="space-y-2 text-[13.5px] leading-relaxed text-ink-soft">
              {o.tips.slice(0, 4).map((t) => <li key={t} className="flex gap-2"><Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />{t}</li>)}
            </ul>
          </section>
        )}

        <section className="mt-6">
          <h3 className="eyebrow mb-2.5">In this outfit</h3>
          <div className="flex flex-wrap gap-1.5">
            {o.items.map((i) => (
              <Link key={i.id} href={`/wardrobe/${i.id}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ivory py-1 pl-1 pr-3 text-xs hover:border-line-strong">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i.thumbUrl} alt="" className="h-6 w-6 rounded-full bg-[#F1ECE3] object-contain" />
                {i.name}
              </Link>
            ))}
          </div>
        </section>

        {o.alternatives.length > 0 && (
          <section className="mt-6">
            <h3 className="eyebrow mb-2.5">Alternative combinations</h3>
            <ul className="space-y-2">
              {o.alternatives.map((a) => (
                <li key={`${a.replaceId}-${a.withId}`} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]">
                  <span className="text-ink-soft">{a.note}</span>
                  <Button size="sm" variant="ghost" onClick={() => swap(a.replaceId, a.withId)} disabled={!!busy}>Try</Button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-7 flex flex-wrap items-center gap-2 border-t border-line pt-5">
          <Button size="icon" variant={o.rating === 1 ? "primary" : "secondary"} aria-label="Like" aria-pressed={o.rating === 1} onClick={() => feedback("like")} loading={busy === "like"}>{busy !== "like" && <ThumbsUp className="h-4 w-4" />}</Button>
          <Button size="icon" variant={o.rating === -1 ? "primary" : "secondary"} aria-label="Dislike" aria-pressed={o.rating === -1} onClick={() => feedback("dislike")} loading={busy === "dislike"}>{busy !== "dislike" && <ThumbsDown className="h-4 w-4" />}</Button>
          <Button variant="secondary" onClick={() => feedback(o.saved ? "unsave" : "save")} loading={busy === "save" || busy === "unsave"}>
            {o.saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />} {o.saved ? "Saved" : "Save"}
          </Button>
          <Button variant="secondary" onClick={() => setReplaceOpen(true)} disabled={!!busy}><Repeat className="h-4 w-4" /> Swap item</Button>
          <div className="relative">
            <Button variant="secondary" onClick={() => setImproveOpen((v) => !v)} loading={busy === "improve"} aria-expanded={improveOpen}>
              <Wand2 className="h-4 w-4" /> Improve <ChevronDown className="h-3.5 w-3.5" />
            </Button>
            {improveOpen && (
              <div className="z-40 animate-fade-up max-sm:fixed max-sm:inset-x-3 max-sm:bottom-24 sm:absolute sm:bottom-full sm:left-0 sm:mb-2 sm:w-60 overflow-hidden rounded-2xl border border-line bg-ivory p-1 shadow-[var(--shadow-lift)]">
                {GOALS.map((g) => (
                  <button key={g.goal} onClick={() => improve(g.goal)} className="block w-full rounded-xl px-3 py-2 text-left text-[13px] hover:bg-sand-soft">{g.label}</button>
                ))}
              </div>
            )}
          </div>
          {showWear && (
            <Button className="sm:ml-auto" onClick={wear} loading={busy === "wear"} disabled={wornToday}>
              <Shirt className="h-4 w-4" /> {wornToday ? "Wearing today" : "Wear today"}
            </Button>
          )}
        </div>
      </div>

      <ReplaceDialog open={replaceOpen} onClose={() => setReplaceOpen(false)} outfit={o} onSwap={async (replaceId, withId) => { setReplaceOpen(false); await swap(replaceId, withId); }} />
    </article>
  );
}
