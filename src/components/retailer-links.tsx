"use client";
import { BadgeCheck, ExternalLink } from "lucide-react";
import * as React from "react";

export interface RetailerLink { key: string; name: string; url: string; homeUrl: string; verified: "verified" | "partly-verified" | "unverified"; note?: string }

/** Retailer search links with an honest verification marker. Never shows prices or stock. */
export function RetailerLinks({ links, max = 5 }: { links: RetailerLink[]; max?: number }) {
  const [all, setAll] = React.useState(false);
  const shown = all ? links : links.slice(0, max);
  return (
    <div className="mt-3">
      <ul className="flex flex-wrap gap-1.5">
        {shown.map((l) => (
          <li key={l.key}>
            <a href={l.url} target="_blank" rel="noopener noreferrer" title={l.note ?? (l.verified === "verified" ? "Search link checked" : undefined)}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-3 py-1.5 text-xs hover:border-line-strong">
              {l.name}
              {l.verified === "verified" ? <BadgeCheck className="h-3 w-3 text-sage" aria-label="search link checked" /> : l.verified === "unverified" ? <span className="text-[10px] text-faint">(unconfirmed)</span> : null}
              <ExternalLink className="h-3 w-3 text-faint" />
            </a>
          </li>
        ))}
      </ul>
      {links.length > max && <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 text-xs text-muted underline underline-offset-2 hover:text-ink">{all ? "Fewer stores" : `${links.length - max} more stores`}</button>}
    </div>
  );
}

