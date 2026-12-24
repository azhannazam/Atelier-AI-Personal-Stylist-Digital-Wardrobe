import * as React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-2xl bg-sand-soft/80", className)} />;
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="font-display text-[2.1rem] leading-[1.05] sm:text-5xl">{title}</h1>
        {description && <p className="mt-3 text-[15px] leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-line-strong bg-paper/60 px-6 py-14 text-center">
      {icon && <div className="mb-4 rounded-full bg-sand-soft p-4 text-ink-soft">{icon}</div>}
      <h3 className="font-display text-2xl">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cn("scrollbar-none -mx-1 flex gap-1 overflow-x-auto px-1", className)}>
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn("shrink-0 rounded-full px-4 py-2 text-[13px] font-medium transition-colors", value === t.value ? "bg-ink text-ivory" : "text-muted hover:bg-sand-soft hover:text-ink")}
        >
          {t.label}
          {t.count !== undefined && <span className={cn("ml-1.5 text-[11px]", value === t.value ? "text-ivory/70" : "text-faint")}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Notice({ tone = "info", children, className }: { tone?: "info" | "warning" | "success"; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-2xl border px-4 py-3 text-[13px] leading-relaxed", tone === "warning" ? "border-clay/25 bg-clay/[0.06] text-ink-soft" : tone === "success" ? "border-sage/25 bg-sage/[0.07] text-ink-soft" : "border-line bg-ivory text-ink-soft", className)}>
      {children}
    </div>
  );
}

export function Meter({ value, label }: { value: number; label?: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand-soft">
        <div className="h-full rounded-full bg-ink transition-[width] duration-700" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
      {label && <span className="w-9 text-right text-xs tabular-nums text-muted">{label}</span>}
    </div>
  );
}
