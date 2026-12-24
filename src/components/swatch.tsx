import { cn } from "@/lib/utils";

export function Swatch({ hex, className, title }: { hex: string; className?: string; title?: string }) {
  return <span title={title} className={cn("inline-block h-3.5 w-3.5 shrink-0 rounded-full border border-black/10", className)} style={{ background: hex }} />;
}

export function Palette({ colors, className }: { colors: string[]; className?: string }) {
  return (
    <div className={cn("flex h-2 overflow-hidden rounded-full", className)} aria-label="Colour palette">
      {colors.map((c, i) => <span key={`${c}-${i}`} className="flex-1" style={{ background: c }} />)}
    </div>
  );
}
