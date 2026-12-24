"use client";
import { ExternalLink, ImagePlus, Link2, Search, Sparkles, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Palette } from "@/components/swatch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { EmptyState, Notice, Skeleton, Tabs } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client";
import { getColor } from "@/lib/fashion/colors";
import { STYLES } from "@/lib/fashion/styles";
import type { InspirationDTO } from "@/lib/inspiration-dto";
import { cn, safeHost } from "@/lib/utils";

/** Outbound search presets. We only open these sites in a new tab — nothing is fetched or scraped. */
const BROWSE = [
  { label: "Men's outfits", q: "outfit inspo men" },
  { label: "Women's outfits", q: "outfit inspo women" },
  { label: "Hijab outfits", q: "outfit inspo women hijab" },
  { label: "Malaysia street style", q: "malaysia street style outfit" },
];
const pinterest = (q: string) => `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(q)}`;
const googleImages = (q: string) => `https://www.google.com/search?udm=2&q=${encodeURIComponent(q)}`;

async function downscale(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", 0.9));
  } catch {
    return file;
  }
}

export function InspirationView({ profileStyles }: { profileStyles: string[] }) {
  const toast = useToast();
  const router = useRouter();
  const [tab, setTab] = React.useState<"saved" | "guides">("saved");
  const [items, setItems] = React.useState<InspirationDTO[] | null>(null);
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [linkOpen, setLinkOpen] = React.useState(false);

  const load = React.useCallback(() => {
    api<{ inspirations: InspirationDTO[] }>("/api/inspiration").then((r) => setItems(r.inspirations)).catch((e) => toast((e as Error).message, "error"));
  }, [toast]);
  React.useEffect(() => { load(); }, [load]);

  async function remove(id: string) {
    const it = items?.find((x) => x.id === id);
    if (!confirm(it?.imageUrl ? "Remove this inspiration? Its photo is deleted too." : "Remove this saved look?")) return;
    try {
      await api(`/api/inspiration/${id}`, { method: "DELETE" });
      setItems((prev) => prev?.filter((i) => i.id !== id) ?? null);
    } catch (e) { toast((e as Error).message, "error"); }
  }

  async function openGuide(styleKey: string, title: string) {
    try {
      const r = await api<{ inspiration: InspirationDTO }>("/api/inspiration", { body: { kind: "style-guide", styleKey, title } });
      router.push(`/inspiration/${r.inspiration.id}`);
    } catch (e) { toast((e as Error).message, "error"); }
  }

  const myStyles = profileStyles.map((k) => STYLES.find((s) => s.key === k)).filter(Boolean).slice(0, 2);

  return (
    <div className="space-y-8">
      <section className="rounded-[var(--radius-card)] border border-line bg-paper p-5 sm:p-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl">Find a look you love</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Browse Pinterest or Google Images in a new tab. When something catches your eye, save the picture (or take a screenshot) and
              upload it here. Atelier analyses it on this computer and rebuilds it from your own wardrobe.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <Button onClick={() => setUploadOpen(true)}><ImagePlus className="h-4 w-4" /> Upload a reference photo</Button>
              <Button variant="secondary" onClick={() => setLinkOpen(true)}><Link2 className="h-4 w-4" /> Save a link</Button>
            </div>
          </div>
          <div className="lg:w-[25rem]">
            <p className="eyebrow mb-2.5">Quick searches</p>
            <ul className="space-y-1.5">
              {[...BROWSE, ...myStyles.map((s) => ({ label: `${s!.label} outfits`, q: `${s!.label} outfit` }))].map((b) => (
                <li key={b.q} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-ivory px-3 py-2 text-[13px]">
                  <span className="inline-flex items-center gap-2 text-ink-soft"><Search className="h-3.5 w-3.5 text-muted" />{b.label}</span>
                  <span className="flex shrink-0 gap-1">
                    <a href={pinterest(b.q)} target="_blank" rel="noopener noreferrer" className="rounded-full px-2.5 py-1 text-xs font-medium text-ink hover:bg-sand-soft">Pinterest <ExternalLink className="inline h-3 w-3" /></a>
                    <a href={googleImages(b.q)} target="_blank" rel="noopener noreferrer" className="rounded-full px-2.5 py-1 text-xs font-medium text-ink hover:bg-sand-soft">Google <ExternalLink className="inline h-3 w-3" /></a>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2.5 text-[11px] leading-relaxed text-faint">
              These open the sites themselves — Atelier never signs in to your accounts, scrapes pages or downloads images for you.
              Only upload pictures for your personal reference; they stay private to your account and are never used to train models.
            </p>
          </div>
        </div>
      </section>

      <div>
        <Tabs tabs={[{ value: "saved", label: "My inspiration", count: items?.filter((i) => i.kind !== "style-guide").length }, { value: "guides", label: "Style guides" }]} value={tab} onChange={setTab} className="mb-5" />
        {tab === "guides" ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {STYLES.map((s) => (
              <button key={s.key} type="button" onClick={() => openGuide(s.key, `${s.label} style guide`)} className="group flex flex-col rounded-2xl border border-line bg-ivory p-4 text-left transition hover:border-line-strong hover:shadow-[var(--shadow-soft)]">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-xl leading-tight">{s.label}</h3>
                  {profileStyles.includes(s.key) && <Badge variant="neutral">Your style</Badge>}
                </div>
                <p className="mt-1 text-[13px] italic text-muted">{s.tagline}</p>
                <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-ink-soft">{s.description}</p>
                <Palette colors={s.palette.slice(0, 6).map((c) => getColor(c)?.hex ?? "#888")} className="mt-3 max-w-[180px]" />
                <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-ink group-hover:underline"><Sparkles className="h-3.5 w-3.5" /> Recreate from my wardrobe</span>
              </button>
            ))}
          </div>
        ) : !items ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="aspect-[3/4] rounded-2xl" />)}</div>
        ) : items.filter((i) => i.kind !== "style-guide").length === 0 ? (
          <EmptyState icon={<ImagePlus className="h-6 w-6" />} title="No inspiration saved yet" description="Upload a photo of a look you like, or start from one of the style guides." action={<Button onClick={() => setUploadOpen(true)}><ImagePlus className="h-4 w-4" /> Upload a reference photo</Button>} />
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {items.filter((i) => i.kind !== "style-guide").map((i) => (
              <li key={i.id} className="group relative">
                <Link href={`/inspiration/${i.id}`} className="block">
                  {i.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.imageUrl} alt={i.title} loading="lazy" className="aspect-[3/4] w-full rounded-2xl bg-sand-soft object-cover" />
                  ) : (
                    <div className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong bg-ivory p-4 text-center">
                      <Link2 className="h-6 w-6 text-muted" />
                      <span className="line-clamp-2 break-all text-[11px] text-muted">{safeHost(i.sourceUrl)}</span>
                    </div>
                  )}
                  <div className="mt-2 flex items-start justify-between gap-2">
                    <p className="line-clamp-2 text-[13px] font-medium leading-snug">{i.title}</p>
                    {i.analysis ? <Badge variant="success" className="shrink-0">Analysed</Badge> : i.kind === "upload" ? <Badge variant="outline" className="shrink-0">New</Badge> : null}
                  </div>
                </Link>
                <button type="button" onClick={() => remove(i.id)} aria-label={`Remove ${i.title}`} className={cn("absolute right-2 top-2 rounded-full bg-ivory/90 p-2 text-muted shadow-sm backdrop-blur transition hover:text-rose [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100")}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <UploadDialog open={uploadOpen} onClose={() => setUploadOpen(false)} onDone={(i) => { setUploadOpen(false); router.push(`/inspiration/${i.id}?analyse=1`); }} />
      <LinkDialog open={linkOpen} onClose={() => setLinkOpen(false)} onDone={() => { setLinkOpen(false); load(); toast("Link saved. To analyse the look, upload a screenshot of it.", "success"); }} />
    </div>
  );
}

function UploadDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (i: InspirationDTO) => void }) {
  const toast = useToast();
  const [file, setFile] = React.useState<File | null>(null);
  const [preview, setPreview] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState("");
  const [source, setSource] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { if (!open) { setFile(null); setPreview(null); setTitle(""); setSource(""); } }, [open]);
  React.useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return toast("Choose a photo first.", "error");
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", await downscale(file), "reference.jpg");
      form.append("title", title || "Reference look");
      if (source.trim()) {
        if (!/^https?:\/\/[^\s/]+\.[^\s]+/i.test(source.trim())) { toast("The source link must start with http:// or https:// (or leave it empty).", "error"); setBusy(false); return; }
        form.append("sourceUrl", source.trim());
      }
      const r = await api<{ inspiration: InspirationDTO }>("/api/inspiration", { form });
      onDone(r.inspiration);
    } catch (err) { toast((err as Error).message, "error"); } finally { setBusy(false); }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Upload a reference photo" description="A screenshot or saved picture of an outfit you'd like to recreate.">
      <form onSubmit={submit} className="space-y-4">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong bg-ivory p-4 text-center text-sm text-muted hover:border-ink">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Selected reference" className="max-h-64 rounded-xl object-contain" />
          ) : (<><ImagePlus className="h-6 w-6" /> Choose a photo</>)}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setPreview(URL.createObjectURL(f)); } }} />
        </label>
        <Field label="Title (optional)" htmlFor="insp-title"><Input id="insp-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Linen look for a beach dinner" /></Field>
        <Field label="Where it's from (optional)" htmlFor="insp-src" hint="Paste the pin or page link so you can find it again. We don't open it."><Input id="insp-src" type="url" value={source} maxLength={2000} onChange={(e) => setSource(e.target.value)} placeholder="https://www.pinterest.com/pin/…" /></Field>
        <p className="text-[11px] leading-relaxed text-faint">Only upload images for your personal reference. The photo is stored privately in your account, metadata is removed, and it's never used to train AI models.</p>
        <Button type="submit" loading={busy} disabled={!file} className="w-full">Upload and analyse</Button>
      </form>
    </Dialog>
  );
}

function LinkDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [title, setTitle] = React.useState("");
  const [url, setUrl] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { if (!open) { setTitle(""); setUrl(""); setNotes(""); } }, [open]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/inspiration", { body: { title: title || "Saved look", sourceUrl: url, notes: notes || null } });
      onDone();
    } catch (err) { toast((err as Error).message, "error"); } finally { setBusy(false); }
  }
  return (
    <Dialog open={open} onClose={onClose} title="Save a link" description="Keep a link to a look (for example a Pinterest pin) as a bookmark.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Link" htmlFor="link-url"><Input id="link-url" type="url" required value={url} maxLength={2000} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" /></Field>
        <Field label="Title" htmlFor="link-title"><Input id="link-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Navy and cream office look" /></Field>
        <Field label="Notes (optional)" htmlFor="link-notes"><Textarea id="link-notes" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} rows={2} /></Field>
        <Notice>Atelier doesn&apos;t download or analyse pages from other sites. To analyse this look, save a screenshot and upload it.</Notice>
        <Button type="submit" loading={busy} className="w-full">Save link</Button>
      </form>
    </Dialog>
  );
}
