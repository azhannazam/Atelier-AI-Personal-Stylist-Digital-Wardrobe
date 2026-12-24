"use client";
import { Check } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * "Select all" + "Confirm selected (n)" bar for items waiting for review.
 * The parent owns the selection; this only renders the controls.
 */
export function BulkConfirmBar({
  total,
  selected,
  onToggleAll,
  onConfirm,
  busy,
  className,
}: {
  total: number;
  selected: number;
  onToggleAll: (all: boolean) => void;
  onConfirm: () => void;
  busy?: boolean;
  className?: string;
}) {
  const allRef = React.useRef<HTMLInputElement>(null);
  const all = total > 0 && selected === total;
  React.useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = selected > 0 && selected < total;
  }, [selected, total]);
  if (total === 0) return null;
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-ivory px-4 py-3", className)}>
      <label className="-my-1.5 inline-flex min-h-11 cursor-pointer items-center gap-2.5 py-1.5 text-sm">
        <input
          ref={allRef}
          type="checkbox"
          className="h-4 w-4 accent-[var(--color-ink)]"
          checked={all}
          onChange={(e) => onToggleAll(e.target.checked)}
          disabled={busy}
        />
        <span>
          Select all <span className="text-muted">· {selected} of {total} selected</span>
        </span>
      </label>
      <div className="flex items-center gap-3">
        <p className="hidden text-xs text-muted md:block">Check the names and categories first. You can still edit any item later.</p>
        <Button size="sm" onClick={onConfirm} loading={busy} disabled={!selected || busy}>
          {!busy && <Check className="h-4 w-4" />} Confirm selected{selected ? ` (${selected})` : ""}
        </Button>
      </div>
    </div>
  );
}

/** Toast text after a bulk confirm; honest when nothing needed confirming. */
export function confirmMessage(confirmed: number, requested: number): { text: string; tone: "success" | "info" } {
  if (confirmed === 0) return { text: "Those items were already confirmed or removed, so nothing changed.", tone: "info" };
  const base = `${confirmed} item${confirmed === 1 ? "" : "s"} confirmed — your stylist can use ${confirmed === 1 ? "it" : "them"} now.`;
  const skipped = requested - confirmed;
  return { text: skipped > 0 ? `${base} ${skipped} ${skipped === 1 ? "was" : "were"} already confirmed or removed.` : base, tone: "success" };
}

/** A selection checkbox that sits on top of an item without triggering its link. */
export function SelectBox({ checked, onChange, label, disabled, className }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; className?: string }) {
  return (
    // 44 px tap target on phones, a little smaller with a mouse.
    <label
      className={cn("inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-ivory/95 shadow-sm ring-1 ring-line sm:h-9 sm:w-9", disabled && "cursor-default opacity-60", className)}
      onClick={(e) => e.stopPropagation()}
    >
      <input type="checkbox" aria-label={label} className="h-4 w-4 accent-[var(--color-ink)]" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
