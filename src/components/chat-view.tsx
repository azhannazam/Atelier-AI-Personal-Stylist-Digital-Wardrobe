"use client";
import { ArrowUp, Cpu, Sparkles, Trash2 } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { OutfitBoard } from "@/components/outfit-board";
import { Button } from "@/components/ui/button";
import { Notice, Skeleton } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client";
import type { OutfitDTO } from "@/lib/wardrobe";
import { cn } from "@/lib/utils";

interface Msg { id: string; role: "user" | "assistant"; content: string; data?: { outfits?: OutfitDTO[]; aiAvailable?: boolean } | null; createdAt: string; pending?: boolean }

const STARTERS = [
  "What should I wear to a wedding this weekend?",
  "What goes well with my beige chinos?",
  "Which of my clothes am I not using enough?",
  "What's the one piece I should buy next?",
  "Help me look more put-together for the office.",
  "It's hot and rainy today — what should I wear?",
];

/** Tiny, safe markdown: paragraphs, bullet/numbered lists and **bold**. No HTML injection. */
function Rich({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  const lines = text.split(/\r?\n/);
  let list: { ordered: boolean; start: number; items: string[] } | null = null;
  let lastOrdered = 0; // numbering continues across bullet sub-lists the model puts between numbered points
  const bold = (s: string, k: string) => s.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") && part.endsWith("**") ? <strong key={`${k}-${i}`} className="font-semibold">{part.slice(2, -2)}</strong> : <React.Fragment key={`${k}-${i}`}>{part.replace(/^#+\s*/, "")}</React.Fragment>));
  const flush = () => {
    if (!list) return;
    const L = list.ordered ? "ol" : "ul";
    blocks.push(<L key={`l${blocks.length}`} start={list.ordered ? list.start : undefined} className={cn("my-2 space-y-1 pl-5", list.ordered ? "list-decimal" : "list-disc")}>{list.items.map((it, i) => <li key={i}>{bold(it, `li${blocks.length}-${i}`)}</li>)}</L>);
    list = null;
  };
  lines.forEach((raw, idx) => {
    const line = raw.trim();
    const ul = line.match(/^[-*•]\s+(.*)$/);
    const ol = line.match(/^(\d+)[.)]\s+(.*)$/);
    if (ul || ol) {
      const ordered = !!ol;
      if (!list || list.ordered !== ordered) {
        flush();
        const n = ol ? Number(ol[1]) : 0;
        list = { ordered, start: ordered ? (n === 1 && lastOrdered > 0 ? lastOrdered + 1 : n) : 1, items: [] };
      }
      if (ol) lastOrdered = list.start + list.items.length;
      list.items.push(ul ? ul[1] : ol![2]);
      return;
    }
    flush();
    if (line) blocks.push(<p key={`p${idx}`} className="my-1.5">{bold(line, `p${idx}`)}</p>);
  });
  flush();
  return <>{blocks}</>;
}

export function ChatView({ name }: { name: string }) {
  const toast = useToast();
  const [messages, setMessages] = React.useState<Msg[] | null>(null);
  const [input, setInput] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [ai, setAi] = React.useState<{ text: boolean; reachable: boolean; textModel?: string } | null>(null);
  const endRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    api<{ messages: Msg[] }>("/api/chat").then((r) => setMessages(r.messages)).catch(() => setMessages([]));
    api<{ text: boolean; reachable: boolean; textModel?: string }>("/api/ai/status").then(setAi).catch(() => setAi(null));
  }, []);
  React.useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || sending) return;
    setInput("");
    setSending(true);
    const temp: Msg = { id: `tmp-${Date.now()}`, role: "user", content: message, createdAt: new Date().toISOString() };
    setMessages((m) => [...(m ?? []), temp, { id: "pending", role: "assistant", content: "", createdAt: "", pending: true }]);
    try {
      const r = await api<{ message: Msg }>("/api/chat", { body: { message } });
      setMessages((m) => [...(m ?? []).filter((x) => x.id !== "pending"), r.message]);
    } catch (e) {
      setMessages((m) => (m ?? []).filter((x) => x.id !== "pending" && x.id !== temp.id));
      setInput(message);
      toast((e as Error).message, "error");
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  async function clear() {
    if (!confirm("Clear the whole conversation?")) return;
    try { await api("/api/chat", { method: "DELETE" }); setMessages([]); } catch (e) { toast((e as Error).message, "error"); }
  }

  const empty = messages && messages.length === 0;

  return (
    <div className="flex min-h-[calc(100dvh-14rem)] flex-col lg:min-h-[calc(100dvh-12rem)]">
      {ai && !ai.text && (
        <Notice tone="warning" className="mb-4">
          The chat runs on a local AI model, which isn&apos;t available right now{ai.reachable ? ` — run "ollama pull ${ai.textModel ?? "qwen2.5:7b"}"` : " — start Ollama"} to enable it.
          The <Link href="/stylist" className="underline">AI Stylist</Link> still works without it.
        </Notice>
      )}

      <div className="flex-1 space-y-5 pb-4">
        {!messages ? (
          <div className="space-y-3"><Skeleton className="h-16 w-2/3" /><Skeleton className="ml-auto h-10 w-1/2" /></div>
        ) : empty ? (
          <div className="mx-auto max-w-2xl pt-6 text-center">
            <span className="inline-flex rounded-full bg-sand-soft p-3"><Sparkles className="h-6 w-6" /></span>
            <h2 className="mt-4 font-display text-3xl">Hi {name.split(" ")[0]}, ask me anything about your style</h2>
            <p className="mt-2 text-sm text-muted">I know every piece in your wardrobe, so my answers use clothes you actually own.</p>
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              {STARTERS.map((s) => (
                <button key={s} type="button" onClick={() => send(s)} disabled={sending || (ai !== null && !ai.text)} className="rounded-2xl border border-line bg-ivory px-4 py-3 text-left text-[13.5px] text-ink-soft transition hover:border-line-strong hover:bg-paper disabled:opacity-50">{s}</button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
              {m.role === "user" ? (
                <div className="max-w-[85%] whitespace-pre-wrap rounded-[1.25rem] rounded-br-md bg-ink px-4 py-2.5 text-[14.5px] text-ivory">{m.content}</div>
              ) : m.pending ? (
                <div className="flex items-center gap-2 rounded-[1.25rem] rounded-bl-md border border-line bg-paper px-4 py-3 text-sm text-muted" aria-live="polite">
                  <span className="flex gap-1"><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.3s]" /><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.15s]" /><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" /></span>
                  Looking through your wardrobe…
                </div>
              ) : (
                <div className="w-full max-w-[92%] sm:max-w-[80%]">
                  <div className="rounded-[1.25rem] rounded-bl-md border border-line bg-paper px-4 py-2.5 text-[14.5px] leading-relaxed text-ink-soft"><Rich text={m.content} /></div>
                  {m.data?.outfits && m.data.outfits.length > 0 && (
                    <ul className="mt-2 grid max-w-xl grid-cols-2 gap-2 sm:grid-cols-3">
                      {m.data.outfits.slice(0, 3).map((o) => (
                        <li key={o.id}>
                          <Link href={`/outfits/${o.id}`} className="block rounded-2xl border border-line bg-ivory p-2 hover:border-line-strong">
                            <OutfitBoard outfit={o} compact link={false} />
                            <p className="mt-1.5 truncate px-1 text-[12.5px] font-medium">{o.name}</p>
                            <p className="px-1 text-[11px] text-muted">Match {o.score} · open to save or swap</p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      <div className="sticky bottom-[calc(3.85rem+env(safe-area-inset-bottom))] z-10 -mx-1 bg-cream/90 px-1 pb-2 pt-2 backdrop-blur lg:bottom-0">
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-end gap-2 rounded-[1.5rem] border border-line bg-paper p-2 shadow-[var(--shadow-soft)]">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
            rows={1}
            maxLength={2000}
            placeholder="Ask your stylist anything…"
            aria-label="Message"
            className="max-h-40 min-h-[2.5rem] flex-1 resize-none bg-transparent px-3 py-2 text-[15px] outline-none placeholder:text-faint"
          />
          <Button type="submit" size="icon" aria-label="Send" loading={sending} disabled={!input.trim() || sending}>{!sending && <ArrowUp className="h-4 w-4" />}</Button>
        </form>
        <div className="mt-1.5 flex items-center justify-between px-2 text-[11px] text-faint">
          <span className="inline-flex items-center gap-1"><Cpu className="h-3 w-3" /> Runs on this computer{ai?.textModel ? ` (${ai.textModel})` : ""}. Answers can be wrong — outfits come from the styling engine.</span>
          {messages && messages.length > 0 && <button type="button" onClick={clear} className="inline-flex items-center gap-1 hover:text-rose"><Trash2 className="h-3 w-3" /> Clear</button>}
        </div>
      </div>
    </div>
  );
}
