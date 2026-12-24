import "server-only";

/**
 * Optional background removal via the local ai-service (rembg, MIT; U²-Net weights, Apache-2.0).
 * Returns a PNG with transparency, or null when the service is not running (the original photo is kept).
 */
const URL_BASE = (process.env.BG_REMOVAL_URL ?? "").replace(/\/$/, "");
let healthy: { at: number; ok: boolean } = { at: 0, ok: false };

export async function bgRemovalAvailable(): Promise<boolean> {
  if (!URL_BASE) return false;
  if (Date.now() - healthy.at < 30_000) return healthy.ok;
  try {
    const res = await fetch(`${URL_BASE}/health`, { signal: AbortSignal.timeout(1500), cache: "no-store" });
    healthy = { at: Date.now(), ok: res.ok };
  } catch {
    healthy = { at: Date.now(), ok: false };
  }
  return healthy.ok;
}

export async function removeBackground(image: Buffer): Promise<Buffer | null> {
  if (!(await bgRemovalAvailable())) return null;
  try {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(image)], { type: "image/webp" }), "image.webp");
    const res = await fetch(`${URL_BASE}/remove-background`, { method: "POST", body: form, signal: AbortSignal.timeout(60_000) });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch (err) {
    console.warn("[bg-removal] failed:", (err as Error).message);
    return null;
  }
}
