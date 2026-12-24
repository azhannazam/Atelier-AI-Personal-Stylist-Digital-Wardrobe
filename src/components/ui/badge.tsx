import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const badge = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-wide", {
  variants: {
    variant: {
      neutral: "bg-sand-soft text-ink-soft",
      outline: "border border-line text-muted bg-ivory",
      dark: "bg-ink text-ivory",
      success: "bg-sage/15 text-sage",
      warning: "bg-clay/12 text-clay",
      danger: "bg-rose/10 text-rose",
    },
  },
  defaultVariants: { variant: "neutral" },
});

export function Badge({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badge>) {
  return <span className={cn(badge({ variant }), className)} {...props} />;
}
