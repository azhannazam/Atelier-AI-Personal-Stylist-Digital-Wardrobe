"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { api, ClientError } from "@/lib/client";

/** Only allow same-origin paths (blocks //evil.com, /\evil.com, https://…, javascript:…). */
function safeRedirect(next: string | null) {
  if (!next || /[\\\u0000-\u001f]/.test(next)) return "/";
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search + url.hash : "/";
  } catch {
    return "/";
  }
}

export function AuthForm({ mode, inviteRequired = false }: { mode: "login" | "register"; inviteRequired?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = React.useState<string | null>(null);
  const [inviteError, setInviteError] = React.useState(false);
  const inviteRef = React.useRef<HTMLInputElement>(null);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setInviteError(false);
    setLoading(true);
    const f = new FormData(e.currentTarget);
    try {
      const body = Object.fromEntries(f.entries());
      const res = await api<{ onboardingCompleted?: boolean }>(`/api/auth/${mode}`, { body });
      const safeNext = safeRedirect(params.get("next"));
      router.replace(mode === "register" || !res.onboardingCompleted ? "/onboarding" : safeNext);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
      // Point at the invite field when the code was the problem.
      const badInvite = err instanceof ClientError && (err.code?.startsWith("invite_") || /invite code/i.test(err.message));
      setInviteError(!!badInvite);
      if (badInvite) inviteRef.current?.focus();
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {mode === "register" && inviteRequired && (
        <Field label="Invite code" htmlFor="inviteCode" hint="It looks like ATL-XXXX-XXXX-XXXX.">
          <Input ref={inviteRef} aria-invalid={inviteError || undefined} id="inviteCode" name="inviteCode" autoComplete="off" autoCapitalize="characters" spellCheck={false} required maxLength={40} defaultValue={(params.get("invite") ?? "").slice(0, 40)} />
        </Field>
      )}
      {mode === "register" && (
        <Field label="Your name" htmlFor="name">
          <Input id="name" name="name" autoComplete="name" required maxLength={80} />
        </Field>
      )}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" htmlFor="password" hint={mode === "register" ? "At least 8 characters." : undefined}>
        <Input id="password" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 8 : 1} />
      </Field>
      {error && <p role="alert" className="rounded-xl bg-rose/10 px-3 py-2 text-sm text-rose">{error}</p>}
      <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
        {mode === "login" ? "Sign in" : "Create account"}
      </Button>
      <p className="text-center text-sm text-muted">
        {mode === "login" ? (
          <>New here? <Link href="/register" className="text-ink underline underline-offset-4">Create an account</Link></>
        ) : (
          <>Already have an account? <Link href="/login" className="text-ink underline underline-offset-4">Sign in</Link></>
        )}
      </p>
    </form>
  );
}
