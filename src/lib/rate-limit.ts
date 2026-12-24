import type { NextRequest } from "next/server";

/** Small in-memory fixed-window limiter (single-process). Good enough for local/self-hosted use. */
const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (buckets.size > 5000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  b.count++;
  return b.count <= limit;
}

/**
 * Client IP for rate limiting. X-Forwarded-For is client-controlled, so it is only trusted
 * when TRUST_PROXY=true (i.e. the app runs behind a reverse proxy that sets it).
 */
export function clientIp(req: NextRequest) {
  if (process.env.TRUST_PROXY === "true") {
    const xff = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (xff) return xff;
  }
  return "direct";
}
