"use client";
import { Check } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

export function Chip({ selected, onClick, children, className, swatch, disabled }: { selected?: boolean; onClick?: () => void; children: React.ReactNode; className?: string; swatch?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] transition-all duration-150",
        selected ? "border-ink bg-ink text-ivory" : "border-line bg-ivory text-ink-soft hover:border-line-strong",
        disabled && "opacity-50",
        className,
      )}
    >
      {swatch && <span className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ background: swatch }} />}
      {selected && !swatch && <Check className="h-3.5 w-3.5" aria-hidden />}
      {children}
    </button>
  );
}

export function ChipGroup<T extends string>({ options, value, onChange, multiple = true, max }: {
  options: { value: T; label: string; swatch?: string }[];
  value: T[];
  onChange: (v: T[]) => void;
  multiple?: boolean;
  max?: number;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const selected = value.includes(o.value);
        return (
          <Chip
            key={o.value}
            swatch={o.swatch}
            selected={selected}
            disabled={!selected && multiple && max !== undefined && value.length >= max}
            onClick={() => {
              if (!multiple) onChange(selected ? [] : [o.value]);
              else onChange(selected ? value.filter((v) => v !== o.value) : [...value, o.value]);
            }}
          >
            {o.label}
          </Chip>
        );
      })}
    </div>
  );
}
