"use client";

export class ClientError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

/** JSON fetch helper for client components. Throws ClientError with the server's message. */
export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown; form?: FormData; signal?: AbortSignal } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method ?? (opts.body || opts.form ? "POST" : "GET"),
    headers: opts.form ? undefined : opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    signal: opts.signal,
    credentials: "same-origin",
  });
  const isJson = res.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await res.json().catch(() => null) : null;
  // Only an expired or missing session sends the user to sign in; other 401s (e.g. a wrong password
  // when confirming account deletion) are shown where they happened.
  if (res.status === 401 && (data as { code?: string })?.code === "unauthorized" && typeof window !== "undefined" && !url.startsWith("/api/auth")) {
    window.location.href = "/login";
  }
  if (!res.ok) throw new ClientError((data as { error?: string })?.error ?? `Request failed (${res.status})`, res.status, (data as { code?: string })?.code);
  return data as T;
}
