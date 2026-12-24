"use client";
/* eslint-disable @next/next/no-img-element */
import { ArrowLeft, Loader2 } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/client";
import type { OutfitDTO } from "@/lib/wardrobe";
import { cn } from "@/lib/utils";

interface Candidate { id: string; name: string; score: number; delta: number; thumbUrl: string }

/** Replace an individual item: pick a piece, then choose from ranked alternatives you own. */
export function ReplaceDialog({ open, onClose, outfit, onSwap }: { open: boolean; onClose: () => void; outfit: OutfitDTO; onSwap: (replaceId: string, withId?: string) => void }) {
  const [target, setTarget] = React.useState<OutfitDTO["items"][number] | null>(null);
  const [candidates, setCandidates] = React.useState<Candidate[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => { if (!open) { setTarget(null); setCandidates(null); setError(null); } }, [open]);

  async function pick(item: OutfitDTO["items"][number]) {
    setTarget(item);
    setCandidates(null);
    setError(null);
    try {
      const r = await api<{ candidates: Candidate[] }>(`/api/outfits/${outfit.id}/replace?itemId=${encodeURIComponent(item.id)}`);
      setCandidates(r.candidates);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const removable = target && !["top", "bottom", "shoes"].includes(target.role);

  return (
    <Dialog open={open} onClose={onClose} wide title={target ? `Replace ${target.name.toLowerCase()}` : "Swap an item"} description={target ? "Ranked by how well each option works with the rest of the outfit." : "Choose the piece you'd like to change."}>
      {!target ? (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {outfit.items.map((i) => (
            <button key={i.id} type="button" onClick={() => pick(i)} aria-label={`Replace ${i.name}`} className="group text-left">
              <div className="aspect-square overflow-hidden rounded-2xl border border-line bg-[#F1ECE3] transition group-hover:border-ink">
                <img src={i.thumbUrl} alt="" className="h-full w-full object-contain p-2" />
              </div>
              <p className="mt-1.5 truncate text-xs">{i.name}</p>
              <p className="text-[11px] capitalize text-muted">{i.role}</p>
            </button>
          ))}
        </div>
      ) : (
        <div>
          <button onClick={() => setTarget(null)} className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Choose another piece</button>
          {error && <p className="text-sm text-rose">{error}</p>}
          {!candidates && !error && <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Finding options…</p>}
          {candidates && candidates.length === 0 && <p className="text-sm text-muted">You don’t own another {target.role} that could replace this one. Add more items to unlock swaps.</p>}
          {candidates && candidates.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {candidates.map((c) => (
                <button key={c.id} type="button" onClick={() => onSwap(target.id, c.id)} aria-label={`Swap in ${c.name}`} className="group text-left">
                  <div className="aspect-square overflow-hidden rounded-2xl border border-line bg-[#F1ECE3] transition group-hover:border-ink">
                    <img src={c.thumbUrl} alt="" className="h-full w-full object-contain p-2" />
                  </div>
                  <p className="mt-1.5 truncate text-xs">{c.name}</p>
                  <p className={cn("text-[11px] tabular-nums", c.delta >= 0 ? "text-sage" : "text-muted")}>Match {c.score} ({c.delta >= 0 ? "+" : ""}{c.delta})</p>
                </button>
              ))}
            </div>
          )}
          {removable && (
            <Button variant="ghost" className="mt-5" onClick={() => onSwap(target.id)}>Remove {target.name.toLowerCase()} from outfit</Button>
          )}
        </div>
      )}
    </Dialog>
  );
}
