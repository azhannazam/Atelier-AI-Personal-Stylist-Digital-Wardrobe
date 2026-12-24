"use client";
import { BarChart3, CheckCircle2, Plus, Search, Shirt, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { BulkConfirmBar, confirmMessage } from "@/components/bulk-confirm-bar";
import { ItemCard } from "@/components/item-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { EmptyState, Notice, Skeleton, Tabs } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client";
import { NAMED_COLORS } from "@/lib/fashion/colors";
import { STYLES } from "@/lib/fashion/styles";
import { CATEGORIES, SEASONS } from "@/lib/fashion/taxonomy";
import { titleCase } from "@/lib/fashion/labels";
import type { ItemDTO } from "@/lib/wardrobe";
import { cn } from "@/lib/utils";

interface ListResponse { items: ItemDTO[]; counts: Record<string, number>; needsReview: number; sampleCount?: number }

export function WardrobeView() {
  const toast = useToast();
  const params = useSearchParams();
  const [category, setCategory] = React.useState(() => { const c = params.get("category"); return c && CATEGORIES.some((x) => x.id === c) ? c : "all"; });
  const [q, setQ] = React.useState("");
  const [debouncedQ, setDebouncedQ] = React.useState("");
  const [color, setColor] = React.useState("");
  const [style, setStyle] = React.useState("");
  const [season, setSeason] = React.useState("");
  const [status, setStatus] = React.useState(params.get("status") === "review" ? "review" : "");
  const [sort, setSort] = React.useState("newest");
  const [showFilters, setShowFilters] = React.useState(false);
  const [data, setData] = React.useState<ListResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [confirming, setConfirming] = React.useState(false);

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 250);
    return () => clearTimeout(t);
  }, [q]);

  const load = React.useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ sort });
    if (category !== "all") params.set("category", category);
    if (debouncedQ) params.set("q", debouncedQ);
    if (color) params.set("color", color);
    if (style) params.set("style", style);
    if (season) params.set("season", season);
    if (status) params.set("status", status);
    try {
      setData(await api<ListResponse>(`/api/items?${params}`));
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [category, debouncedQ, color, style, season, status, sort, toast]);

  React.useEffect(() => { load(); }, [load]);

  const total = data ? Object.values(data.counts).reduce((a, b) => a + b, 0) : 0;
  const activeFilters = [color, style, season, status].filter(Boolean).length;
  const hasSample = (data?.sampleCount ?? 0) > 0;
  // In the "Needs review" view, items can be ticked and confirmed together.
  const reviewMode = status === "review";
  const reviewable = reviewMode && data ? data.items.filter((i) => i.status === "review") : [];
  const selectedIds = reviewable.filter((i) => selected.has(i.id)).map((i) => i.id);

  async function confirmSelected() {
    if (!selectedIds.length) return;
    setConfirming(true);
    try {
      const r = await api<{ confirmed: string[] }>("/api/items/confirm", { body: { ids: selectedIds } });
      setSelected(new Set());
      const msg = confirmMessage(r.confirmed.length, selectedIds.length);
      toast(msg.text, msg.tone);
      await load();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setConfirming(false);
    }
  }

  async function loadSample() {
    setBusy(true);
    try {
      const r = await api<{ added: number }>("/api/items/sample", { method: "POST" });
      toast(r.added ? `Added ${r.added} sample items (clearly marked "Sample").` : "Sample items are already in your wardrobe.", "success");
      load();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  }

  async function removeSample() {
    setBusy(true);
    try {
      const r = await api<{ removed: number }>("/api/items/sample", { method: "DELETE" });
      toast(`Removed ${r.removed} sample items.`, "success");
      load();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  }

  return (
    <div>
      {data && data.needsReview > 0 && status !== "review" && (
        <Notice tone="warning" className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <span><strong className="font-medium">{data.needsReview} item{data.needsReview > 1 ? "s" : ""} waiting for review.</strong> Check what the AI detected, then confirm them one by one or all together — the stylist only uses confirmed items.</span>
          <Button size="sm" variant="secondary" onClick={() => setStatus("review")}>Review now</Button>
        </Notice>
      )}

      <Tabs
        value={category}
        onChange={setCategory}
        tabs={[{ value: "all", label: "All", count: total }, ...CATEGORIES.map((c) => ({ value: c.id, label: c.name, count: data?.counts[c.id] ?? 0 }))]}
        className="mb-4"
      />

      <div className="mb-5 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, brand, type or notes" className="pl-10" aria-label="Search wardrobe" />
          {q && <button onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-label="Clear search"><X className="h-4 w-4" /></button>}
        </div>
        <div className="flex gap-2">
          <Button variant={activeFilters ? "primary" : "secondary"} onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
            <SlidersHorizontal className="h-4 w-4" /> Filters{activeFilters ? ` (${activeFilters})` : ""}
          </Button>
          <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" className="w-auto min-w-[150px]">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name A–Z</option>
            <option value="color">Colour</option>
            <option value="formality">Most formal</option>
            <option value="most-worn">Most worn</option>
            <option value="least-worn">Least worn</option>
          </Select>
        </div>
      </div>

      {showFilters && (
        <div className="mb-6 grid animate-fade-up gap-3 rounded-2xl border border-line bg-paper p-4 sm:grid-cols-2 lg:grid-cols-5">
          <Select value={color} onChange={(e) => setColor(e.target.value)} aria-label="Colour">
            <option value="">Any colour</option>
            {NAMED_COLORS.map((c) => <option key={c.name} value={c.name}>{c.label}</option>)}
          </Select>
          <Select value={style} onChange={(e) => setStyle(e.target.value)} aria-label="Style">
            <option value="">Any style</option>
            {STYLES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </Select>
          <Select value={season} onChange={(e) => setSeason(e.target.value)} aria-label="Season">
            <option value="">Any season</option>
            {SEASONS.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">Any status</option>
            <option value="review">Needs review</option>
            <option value="ready">Confirmed</option>
          </Select>
          <Button variant="ghost" onClick={() => { setColor(""); setStyle(""); setSeason(""); setStatus(""); }} disabled={!activeFilters}>Clear filters</Button>
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="aspect-[4/5]" />)}
        </div>
      ) : data && data.items.length ? (
        <>
          {reviewable.length > 0 && (
            <BulkConfirmBar
              className="mb-5"
              total={reviewable.length}
              selected={selectedIds.length}
              onToggleAll={(all) => setSelected(all ? new Set(reviewable.map((i) => i.id)) : new Set())}
              onConfirm={confirmSelected}
              busy={confirming}
            />
          )}
          <div className={cn("grid grid-cols-2 gap-x-4 gap-y-6 transition-opacity sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5", loading && "opacity-60")}>
            {data.items.map((item) =>
              reviewMode && item.status === "review" ? (
                <ItemCard key={item.id} item={item} selected={selected.has(item.id)} selectDisabled={confirming} onSelect={(v) => setSelected((s) => { const n = new Set(s); if (v) n.add(item.id); else n.delete(item.id); return n; })} />
              ) : (
                <ItemCard key={item.id} item={item} />
              ),
            )}
          </div>
        </>
      ) : total === 0 ? (
        <EmptyState
          icon={<Shirt className="h-7 w-7" strokeWidth={1.5} />}
          title="Your wardrobe is empty"
          description="Photograph your clothes and accessories — the AI identifies each piece so your stylist can start combining them."
          action={
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <Link href="/wardrobe/add" className={buttonVariants({ size: "lg" })}><Plus className="h-4 w-4" /> Add your first items</Link>
              <Button variant="ghost" onClick={loadSample} loading={busy}>Try with a sample wardrobe</Button>
            </div>
          }
        />
      ) : reviewMode && data?.needsReview === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-7 w-7" strokeWidth={1.5} />}
          title="All caught up"
          description="Every item has been reviewed, so your stylist can use your whole wardrobe."
          action={<Button variant="secondary" onClick={() => setStatus("")}>Show all items</Button>}
        />
      ) : (
        <EmptyState title="Nothing matches" description="Try a different search or clear the filters." action={<Button variant="secondary" onClick={() => { setQ(""); setColor(""); setStyle(""); setSeason(""); setStatus(""); setCategory("all"); }}>Reset</Button>} />
      )}

      {total > 0 && (
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-sm text-muted">
          <Link href="/wardrobe/insights" className="inline-flex items-center gap-2 text-ink hover:underline underline-offset-4"><BarChart3 className="h-4 w-4" /> See Wardrobe Intelligence</Link>
          {hasSample ? (
            <button onClick={removeSample} disabled={busy} className="text-xs hover:text-ink">Remove sample items</button>
          ) : (
            <button onClick={loadSample} disabled={busy} className="text-xs hover:text-ink">Add sample items for testing</button>
          )}
        </div>
      )}
    </div>
  );
}
