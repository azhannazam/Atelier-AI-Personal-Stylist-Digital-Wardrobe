"use client";
import { CheckCircle2, CircleAlert, Download, LogOut, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";

interface AiStatus { enabled: boolean; reachable: boolean; vision: boolean; text: boolean; visionModel: string; textModel: string; backgroundRemoval: boolean }
interface User { name: string | null; email: string; trainingConsent: boolean; createdAt: string }

function Section({ title, description, children }: { title: string; description?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="font-display text-xl">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  );
}

function StatusRow({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-start gap-3 py-2.5">
      {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-hidden /> : <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-clay" aria-hidden />}
      <div className="min-w-0">
        <p className="text-sm font-medium">{label} <span className="font-normal text-muted">— {ok ? "available" : "not available"}</span></p>
        <p className="text-[12.5px] text-muted">{detail}</p>
      </div>
    </li>
  );
}

export function SettingsView({ user: initial }: { user: User }) {
  const toast = useToast();
  const router = useRouter();
  const [user, setUser] = React.useState(initial);
  const [name, setName] = React.useState(initial.name ?? "");
  const [ai, setAi] = React.useState<AiStatus | null>(null);
  const [aiLoading, setAiLoading] = React.useState(true);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [del, setDel] = React.useState(false);
  const [pw, setPw] = React.useState("");
  const [confirmText, setConfirmText] = React.useState("");
  const [delErr, setDelErr] = React.useState("");

  const loadAi = React.useCallback(() => {
    setAiLoading(true);
    api<AiStatus>("/api/ai/status").then(setAi).catch(() => setAi(null)).finally(() => setAiLoading(false));
  }, []);
  React.useEffect(loadAi, [loadAi]);

  async function patch(data: Partial<Pick<User, "name" | "trainingConsent">>, msg: string) {
    setBusy(Object.keys(data)[0]);
    try {
      const r = await api<{ user: User }>("/api/settings", { method: "PATCH", body: data });
      setUser((u) => ({ ...u, ...r.user }));
      toast(msg, "success");
      router.refresh();
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(null); }
  }

  async function action(key: string, fn: () => Promise<string>) {
    setBusy(key);
    try { toast(await fn(), "success"); router.refresh(); } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(null); }
  }

  async function deleteAccount() {
    setDelErr("");
    setBusy("delete");
    try {
      await api("/api/account", { method: "DELETE", body: { password: pw, confirm: confirmText } });
      window.location.href = "/login?deleted=1";
    } catch (e) { setDelErr((e as Error).message); setBusy(null); }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-5">
        <Section title="Account" description={<>Signed in as <span className="text-ink">{user.email}</span> · member since {new Date(user.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</>}>
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim() && name.trim() !== user.name) patch({ name: name.trim() }, "Name updated."); }}>
            <Field label="Display name" htmlFor="name" className="flex-1"><Input id="name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></Field>
            <Button type="submit" variant="secondary" loading={busy === "name"} disabled={!name.trim() || name.trim() === user.name}>Save</Button>
          </form>
          <p className="mt-3 text-[13px] text-muted">Body measurements, style goals and preferred brands live in your <Link href="/profile" className="underline">profile</Link>.</p>
          <Button variant="ghost" size="sm" className="mt-3 -ml-2" onClick={async () => { await api("/api/auth/logout", { method: "POST" }).catch(() => undefined); window.location.href = "/login"; }}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </Section>

        <Section title="Privacy & your photos" description="Your wardrobe is private to your account. Photos are stored on this computer and are only shown to you.">
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-ivory p-4">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--color-ink)]" checked={user.trainingConsent} disabled={busy === "trainingConsent"} onChange={(e) => patch({ trainingConsent: e.target.checked }, e.target.checked ? "Consent recorded." : "Consent withdrawn.")} />
            <span>
              <span className="block text-sm font-medium">Allow my photos to be used to improve the AI models</span>
              <span className="mt-1 block text-[12.5px] text-muted">Off by default. Atelier does not train any model today. This setting only records your choice so a future feature can never use your photos without it. You can turn it off at any time.</span>
            </span>
          </label>
          <ul className="mt-4 space-y-1.5 text-[13px] text-muted">
            <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />Photos are analysed by a model running on this computer. They are never sent to a cloud AI service.</li>
            <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />Atelier never estimates your body type or appearance from photos.</li>
            <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />Deleting an item deletes its photo files too.</li>
          </ul>
        </Section>

        <Section title="Your data">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-sm font-medium">Export everything</p><p className="text-[12.5px] text-muted">A JSON file with your profile, wardrobe, outfits, plans, history and chats.</p></div>
              <a href="/api/account/export" download className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-ivory px-3.5 text-[13px] hover:border-line-strong"><Download className="h-3.5 w-3.5" /> Download</a>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
              <div><p className="text-sm font-medium">Reset learned preferences</p><p className="text-[12.5px] text-muted">Forget what your likes and dislikes have taught the stylist. Saved outfits stay.</p></div>
              <Button size="sm" variant="secondary" loading={busy === "prefs"} onClick={() => { if (confirm("Reset learned style preferences?")) action("prefs", async () => { const r = await api<{ removed: number }>("/api/preferences", { method: "DELETE" }); return `Reset ${r.removed} learned preference${r.removed === 1 ? "" : "s"}.`; }); }}><RefreshCw className="h-3.5 w-3.5" /> Reset</Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
              <div><p className="text-sm font-medium">Remove sample items</p><p className="text-[12.5px] text-muted">Deletes the labelled demo items and any outfits that used them.</p></div>
              <Button size="sm" variant="secondary" loading={busy === "samples"} onClick={() => { if (confirm("Remove all sample items and outfits that use them?")) action("samples", async () => { const r = await api<{ removed: number }>("/api/items/sample", { method: "DELETE" }); return r.removed ? `Removed ${r.removed} sample items.` : "There were no sample items."; }); }}><Trash2 className="h-3.5 w-3.5" /> Remove</Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
              <div><p className="text-sm font-medium text-rose">Delete account</p><p className="text-[12.5px] text-muted">Permanently deletes your account, every photo and all data. This cannot be undone.</p></div>
              <Button size="sm" variant="danger" onClick={() => { setDel(true); setPw(""); setConfirmText(""); setDelErr(""); }}>Delete account</Button>
            </div>
          </div>
        </Section>
      </div>

      <div className="space-y-5">
        <Section title="Local AI" description="Atelier's AI runs on this computer through Ollama, so there are no API keys or usage costs. If a model is missing, those features turn off and the app says so. It never makes up a result.">
          {aiLoading ? <div className="space-y-2"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div> : !ai ? (
            <p className="text-sm text-muted">Couldn&apos;t check the AI status.</p>
          ) : (
            <>
              <ul className="divide-y divide-line">
                <StatusRow ok={ai.reachable} label="Ollama service" detail={ai.reachable ? "Running on this computer." : ai.enabled ? "Not reachable. Install Ollama from ollama.com and start it." : "Turned off in this install (AI_ENABLED=false)."} />
                <StatusRow ok={ai.vision} label={`Photo recognition (${ai.visionModel})`} detail={ai.vision ? "Detects category, colour and style from your photos and reference looks." : `Run "ollama pull ${ai.visionModel}". Until then you can enter item details by hand.`} />
                <StatusRow ok={ai.text} label={`Chat & styling notes (${ai.textModel})`} detail={ai.text ? "Powers the chat and the optional written notes on outfits." : `Run "ollama pull ${ai.textModel}". Outfit generation still works, because it uses the built-in styling engine.`} />
                <StatusRow ok={ai.backgroundRemoval} label="Background removal" detail={ai.backgroundRemoval ? "Cut-out photos for a clean wardrobe gallery." : "Optional AI service (rembg) isn't running. Photos are kept as they are."} />
              </ul>
              <Button size="sm" variant="ghost" className="mt-2 -ml-2" onClick={loadAi}><RefreshCw className="h-3.5 w-3.5" /> Check again</Button>
            </>
          )}
        </Section>

        <Section title="What this costs">
          <dl className="space-y-3 text-[13px]">
            {[
              ["Free & open-source", "Next.js, PostgreSQL, Prisma, Ollama, Qwen models, sharp, rembg. Free to use and change, and runs on your own hardware.", "bg-sage"],
              ["Free service, no key", "Open-Meteo weather and place search (no account needed; non-commercial use with attribution) and Google Fonts (downloaded once at build time, then served by this app). Docker Desktop is free for personal and small-business use. Free, but run by someone else, under their terms.", "bg-clay"],
              ["Paid", "Nothing. Atelier doesn't use any paid API. Store prices aren't fetched. Atelier only links to each store's own search.", "bg-line-strong"],
            ].map(([t, d, c]) => (
              <div key={t} className="flex gap-3"><span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", c)} aria-hidden /><div><dt className="font-medium">{t}</dt><dd className="text-muted">{d}</dd></div></div>
            ))}
          </dl>
          <p className="mt-4 text-[11.5px] text-faint">Weather data by <a className="underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> (CC BY 4.0).</p>
        </Section>
      </div>

      <Dialog open={del} onClose={() => setDel(false)} title="Delete your account?" description="This permanently removes your wardrobe, photos, outfits, plans and chats. Download an export first if you want to keep anything.">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); deleteAccount(); }}>
          <Field label="Password" htmlFor="del-pw"><Input id="del-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <Field label='Type "DELETE" to confirm' htmlFor="del-confirm"><Input id="del-confirm" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" /></Field>
          {delErr && <p className="text-sm text-rose" role="alert">{delErr}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setDel(false)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={busy === "delete"} disabled={!pw || confirmText !== "DELETE"}>Delete forever</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
