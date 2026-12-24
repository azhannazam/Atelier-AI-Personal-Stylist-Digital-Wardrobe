"use client";
import { Camera, CheckCircle2, Cpu, ImageOff, ImagePlus, Loader2, Scissors, XCircle } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { BulkConfirmBar, SelectBox, confirmMessage } from "@/components/bulk-confirm-bar";
import { ItemEditor } from "@/components/item-editor";
import { ItemImage } from "@/components/item-image";
import { Button, buttonVariants } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client";
import { categoryLabel, colorLabel, subLabel } from "@/lib/fashion/labels";
import type { ItemDTO } from "@/lib/wardrobe";
import { cn } from "@/lib/utils";

interface AiStatus { reachable: boolean; vision: boolean; visionModel: string; backgroundRemoval: boolean }
interface QueueEntry {
  key: string;
  file: File;
  preview: string;
  state: "queued" | "uploading" | "done" | "error";
  error?: string;
  item?: ItemDTO;
  aiUsed?: boolean;
  bgRemoved?: boolean;
  isClothing?: boolean;
}

/** Downscale big phone photos in the browser before upload (faster, avoids the 10 MB limit). */
async function prepare(file: File): Promise<Blob> {
  if (file.size < 1.5 * 1024 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b ?? file), "image/jpeg", 0.9));
  } catch {
    return file; // e.g. HEIC in browsers that can't decode it — the server will explain
  }
}

export function UploadPanel({ welcome }: { welcome?: boolean }) {
  const [status, setStatus] = React.useState<AiStatus | null>(null);
  const [removeBg, setRemoveBg] = React.useState(true);
  const [queue, setQueue] = React.useState<QueueEntry[]>([]);
  const [openKey, setOpenKey] = React.useState<string | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [confirming, setConfirming] = React.useState(false);
  const toast = useToast();
  const running = React.useRef(false);
  const cameraRef = React.useRef<HTMLInputElement>(null);
  const galleryRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    api<AiStatus>("/api/ai/status").then(setStatus).catch(() => setStatus(null));
  }, []);

  const update = (key: string, patch: Partial<QueueEntry>) => setQueue((q) => q.map((e) => (e.key === key ? { ...e, ...patch } : e)));

  // Sequential queue: the local GPU handles one image at a time best. Photos added while a
  // batch is running are appended to the pending list and picked up by the same loop.
  const pending = React.useRef<QueueEntry[]>([]);
  const removeBgRef = React.useRef(removeBg);
  React.useEffect(() => { removeBgRef.current = removeBg; }, [removeBg]);

  const processQueue = React.useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      let entry: QueueEntry | undefined;
      while ((entry = pending.current.shift())) {
        const key = entry.key;
        update(key, { state: "uploading" });
        try {
          const form = new FormData();
          form.append("file", await prepare(entry.file), entry.file.name.replace(/\.[^.]+$/, "") + ".jpg");
          form.append("removeBackground", String(removeBgRef.current));
          const r = await api<{ item: ItemDTO; detection: { aiUsed: boolean; bgRemoved: boolean; isClothing: boolean } }>("/api/items", { form });
          update(key, { state: "done", item: r.item, aiUsed: r.detection.aiUsed, bgRemoved: r.detection.bgRemoved, isClothing: r.detection.isClothing });
        } catch (e) {
          update(key, { state: "error", error: (e as Error).message });
        }
      }
    } finally {
      running.current = false;
    }
  }, []);

  function addFiles(list: FileList | File[]) {
    const files = Array.from(list).filter((f) => f.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp|avif)$/i.test(f.name)).slice(0, 30);
    if (!files.length) return;
    const entries: QueueEntry[] = files.map((file) => ({ key: `${file.name}-${file.size}-${Math.random()}`, file, preview: URL.createObjectURL(file), state: "queued" }));
    setQueue((q) => [...entries, ...q]);
    pending.current.push(...entries);
    setTimeout(() => processQueue(), 0);
  }

  const doneCount = queue.filter((e) => e.state === "done").length;
  const pendingCount = queue.filter((e) => e.state === "queued" || e.state === "uploading").length;
  // Items that finished uploading and still wait for the user's OK.
  const reviewable = queue.filter((e) => e.state === "done" && e.item && e.item.status === "review");
  const selectedReviewable = reviewable.filter((e) => selected.has(e.key));

  const toggle = (key: string, on: boolean) =>
    setSelected((s) => { const n = new Set(s); if (on) n.add(key); else n.delete(key); return n; });

  async function confirmSelected() {
    const picks = selectedReviewable.filter((e) => e.item);
    if (!picks.length) return;
    setConfirming(true);
    try {
      const r = await api<{ confirmed: string[] }>("/api/items/confirm", { body: { ids: picks.map((e) => e.item!.id) } });
      const ok = new Set(r.confirmed);
      // Items not confirmed here were changed elsewhere (confirmed in another tab, or deleted):
      // fetch their current state so the list doesn't keep showing them as waiting.
      const stale = picks.filter((e) => !ok.has(e.item!.id));
      const fresh = new Map<string, ItemDTO | null>();
      await Promise.all(stale.map(async (e) => {
        try { fresh.set(e.key, (await api<{ item: ItemDTO }>(`/api/items/${e.item!.id}`)).item); } catch { fresh.set(e.key, null); }
      }));
      setQueue((q) => q
        .filter((e) => fresh.get(e.key) !== null)
        .map((e) => {
          if (e.item && ok.has(e.item.id)) return { ...e, item: { ...e.item, status: "ready" } };
          const f = fresh.get(e.key);
          return f ? { ...e, item: f } : e;
        }));
      setSelected((s) => { const n = new Set(s); for (const e of picks) n.delete(e.key); return n; });
      if (openKey && picks.some((e) => e.key === openKey)) setOpenKey(null);
      const msg = confirmMessage(r.confirmed.length, picks.length);
      toast(msg.text, msg.tone);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div className="space-y-6">
      {welcome && (
        <Notice tone="success">
          <strong className="font-medium">Your profile is ready.</strong> Now photograph a few pieces — even 3 tops, 2 bottoms and a pair of shoes are enough for your first outfits.
        </Notice>
      )}

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
        className={cn("rounded-[var(--radius-card)] border-2 border-dashed bg-paper px-5 py-10 text-center transition-colors sm:py-14", dragging ? "border-ink bg-sand-soft/50" : "border-line-strong")}
      >
        <p className="font-display text-3xl">Add clothes & accessories</p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
          One item per photo works best — lay it flat or hang it against a plain background in good light. You can select many photos at once.
        </p>
        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button size="lg" onClick={() => cameraRef.current?.click()}><Camera className="h-4 w-4" /> Take a photo</Button>
          <Button size="lg" variant="secondary" onClick={() => galleryRef.current?.click()}><ImagePlus className="h-4 w-4" /> Upload from gallery</Button>
        </div>
        <p className="mt-4 hidden text-xs text-faint sm:block">…or drag and drop photos here · JPEG, PNG, WebP or AVIF · up to 10 MB each</p>
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
        <input ref={galleryRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-ivory p-4 text-[13px] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
          {status === null ? <span className="text-muted">Checking local AI…</span> : status.vision ? (
            <span>Recognition runs <strong className="font-medium">on this computer</strong> with {status.visionModel} — your photos aren’t sent to any external AI service.</span>
          ) : (
            <span>The local vision model isn’t available, so Atelier will <strong className="font-medium">measure colours only</strong> and ask you to fill in the rest. {status.reachable ? `Run "ollama pull ${status.visionModel}" to enable recognition.` : "Start Ollama to enable recognition."}</span>
          )}
        </div>
        <label className={cn("flex shrink-0 items-center gap-2", !status?.backgroundRemoval && "text-faint")} title={status?.backgroundRemoval ? "" : "Start the optional ai-service to enable background removal"}>
          <input type="checkbox" checked={removeBg && !!status?.backgroundRemoval} disabled={!status?.backgroundRemoval} onChange={(e) => setRemoveBg(e.target.checked)} className="accent-ink" />
          <Scissors className="h-3.5 w-3.5" /> Remove background{!status?.backgroundRemoval && " (service off)"}
        </label>
      </div>

      {queue.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-2xl">This session</h2>
            <p className="text-sm text-muted">{pendingCount ? `Analysing ${pendingCount} photo${pendingCount > 1 ? "s" : ""}…` : `${doneCount} added`}</p>
          </div>
          {reviewable.length > 0 && (
            <BulkConfirmBar
              className="mb-3"
              total={reviewable.length}
              selected={selectedReviewable.length}
              onToggleAll={(all) => setSelected(all ? new Set(reviewable.map((e) => e.key)) : new Set())}
              onConfirm={confirmSelected}
              busy={confirming}
            />
          )}
          <ul className="space-y-3">
            {queue.map((e) => (
              <li key={e.key} className="animate-fade-up overflow-hidden rounded-2xl border border-line bg-paper">
                <div className="flex items-center gap-4 p-3">
                  {e.state === "done" && e.item?.status === "review" && (
                    <SelectBox checked={selected.has(e.key)} onChange={(v) => toggle(e.key, v)} label={`Select ${e.item.name}`} disabled={confirming} className="shrink-0" />
                  )}
                  {e.state === "error" && !e.item ? (
                    <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded-xl bg-[#F3EFE7] text-faint" aria-hidden><ImageOff className="h-5 w-5" /></div>
                  ) : (
                    <ItemImage src={e.item?.thumbUrl ?? e.preview} alt={e.item?.name ?? e.file.name} className="h-20 w-16 shrink-0 rounded-xl" label={false} />
                  )}
                  <div className="min-w-0 flex-1">
                    {e.state === "done" && e.item ? (
                      <>
                        <p className="truncate font-medium">{e.item.name}</p>
                        <p className="text-xs text-muted">{categoryLabel(e.item.categoryId)} · {subLabel(e.item.subcategory)} · {colorLabel(e.item.primaryColor)}</p>
                        <p className="mt-1 text-[11px] text-faint">{e.aiUsed ? "Identified by local AI" : "Colours measured — please complete the details"}{e.bgRemoved ? " · background removed" : ""}</p>
                        {e.isClothing === false && <p className="mt-1 text-[11px] text-clay">The AI isn’t sure this is a clothing item — please check.</p>}
                      </>
                    ) : e.state === "error" ? (
                      <>
                        <p className="truncate font-medium">{e.file.name}</p>
                        <p className="flex items-center gap-1 text-xs text-rose"><XCircle className="h-3.5 w-3.5" /> {e.error}</p>
                      </>
                    ) : (
                      <>
                        <p className="truncate font-medium">{e.file.name}</p>
                        <p className="flex items-center gap-1.5 text-xs text-muted">
                          {e.state === "uploading" ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Uploading & identifying…</> : "Waiting…"}
                        </p>
                      </>
                    )}
                  </div>
                  {e.state === "done" && e.item && (
                    e.item.status === "ready" ? (
                      <span className="flex items-center gap-1 text-xs text-sage"><CheckCircle2 className="h-4 w-4" /> Confirmed</span>
                    ) : (
                      <Button size="sm" variant={openKey === e.key ? "primary" : "secondary"} onClick={() => setOpenKey(openKey === e.key ? null : e.key)}>
                        {openKey === e.key ? "Close" : "Review"}
                      </Button>
                    )
                  )}
                </div>
                {openKey === e.key && e.item && (
                  <div className="border-t border-line p-4 sm:p-6">
                    <ItemEditor
                      compact
                      item={e.item}
                      onSaved={(item) => { update(e.key, { item }); if (item.status === "ready") setOpenKey(null); }}
                      onDeleted={() => setQueue((q) => q.filter((x) => x.key !== e.key))}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
          {doneCount > 0 && !pendingCount && (
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Link href="/wardrobe?status=review" className={buttonVariants({ variant: "secondary" })}>Review all in wardrobe</Link>
              <Link href="/" className={buttonVariants()}>See today’s outfit</Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
