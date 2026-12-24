/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

/**
 * Wardrobe item image. Private photos are served by /api/images (auth-checked),
 * so we use a plain <img> rather than next/image (which can't forward cookies).
 */
export function ItemImage({ src, alt, isIllustration, isSample, className, fit = "contain", label = true }: {
  src: string;
  alt: string;
  isIllustration?: boolean;
  isSample?: boolean;
  className?: string;
  fit?: "contain" | "cover";
  label?: boolean;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-[#F3EFE7]", className)}>
      <img src={src} alt={alt} loading="lazy" decoding="async" className={cn("h-full w-full", fit === "contain" ? "object-contain p-[6%]" : "object-cover")} />
      {label && (isSample || isIllustration) && (
        <span className="absolute left-2 top-2 rounded-full bg-ivory/90 px-2 py-0.5 text-[9.5px] font-medium uppercase tracking-wider text-muted backdrop-blur">
          {isSample ? "Sample" : "Illustration"}
        </span>
      )}
    </div>
  );
}
