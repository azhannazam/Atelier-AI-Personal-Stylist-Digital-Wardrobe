import { test as base, expect, type APIRequestContext, type Page } from "@playwright/test";
import { randomBytes, randomInt } from "node:crypto";
import { createTestInvite } from "./db";

export interface TestUser {
  name: string;
  email: string;
  password: string;
}

interface UserOptions {
  /** Load the labelled sample wardrobe (19 items). Default true. */
  samples?: boolean;
  /** Mark onboarding as finished. Default true. */
  onboarded?: boolean;
}

/** Throwaway accounts always match this, so cleanup can find leftovers safely. */
export const TEST_EMAIL = /^e2e-[0-9a-f]{12}@example\.com$/;

export function newCredentials(): TestUser {
  const id = randomBytes(6).toString("hex");
  return { name: "E2E Tester", email: `e2e-${id}@example.com`, password: `e2e-pass-${id}` };
}

/** Same-origin header the app's CSRF check expects on API writes. */
export function originHeader(baseURL: string) {
  return { Origin: new URL(baseURL).origin };
}

/**
 * A made-up client address from the TEST-NET range. The test server runs with TRUST_PROXY=true,
 * so each account gets its own sign-up rate-limit bucket and repeated runs don't hit the
 * 30-per-hour limit. (A normal server ignores this header.)
 */
export function fakeClientIp() {
  return `198.51.100.${randomInt(1, 255)}`;
}

async function call(request: APIRequestContext, baseURL: string, method: string, url: string, data?: unknown, extra: Record<string, string> = {}) {
  const res = await request.fetch(url, { method, data, headers: { ...originHeader(baseURL), ...extra }, timeout: 60_000 });
  if (!res.ok()) throw new Error(`${method} ${url} → ${res.status()} ${await res.text()}`);
  return res.json();
}

/**
 * Registers an account through the API using the page's cookie jar, so the
 * page is signed in as that user afterwards. If a later setup step fails, the
 * account is deleted before the error is re-thrown.
 */
export async function createUser(page: Page, baseURL: string, opts: UserOptions = {}): Promise<TestUser> {
  const user = newCredentials();
  const req = page.request;
  // The test server is invite-only; a server without INVITE_ONLY simply ignores the code.
  await call(req, baseURL, "POST", "/api/auth/register", { ...user, inviteCode: await createTestInvite() }, { "X-Forwarded-For": fakeClientIp() });
  try {
    if (opts.onboarded !== false) {
      await call(req, baseURL, "PUT", "/api/profile", {
        styles: ["smart-casual", "minimalist"],
        defaultOccasion: "casual-day",
        city: "Kuala Lumpur", latitude: 3.14, longitude: 101.69,
        onboardingCompleted: true,
      });
    }
    if (opts.samples !== false) await call(req, baseURL, "POST", "/api/items/sample");
  } catch (e) {
    await deleteUser(req, baseURL, user);
    throw e;
  }
  return user;
}

/**
 * Deletes the account. Signs in again first if the session is gone (e.g. the
 * test signed out). Already-deleted accounts are fine; anything else is reported.
 */
export async function deleteUser(request: APIRequestContext, baseURL: string, user: TestUser) {
  const del = () =>
    request.fetch("/api/account", { method: "DELETE", data: { password: user.password, confirm: "DELETE" }, headers: originHeader(baseURL), failOnStatusCode: false });
  try {
    let res = await del();
    if (res.status() === 401) {
      const login = await request.post("/api/auth/login", { data: { email: user.email, password: user.password }, headers: originHeader(baseURL), failOnStatusCode: false });
      if (login.status() === 401) return; // the account no longer exists
      res = await del();
    }
    if (!res.ok()) console.warn(`[e2e] could not delete ${user.email}: ${res.status()} ${await res.text()}`);
  } catch (e) {
    console.warn(`[e2e] could not delete ${user.email}: ${(e as Error).message}`);
  }
}

export async function apiGet<T = unknown>(request: APIRequestContext, url: string): Promise<T> {
  const res = await request.get(url);
  if (!res.ok()) throw new Error(`GET ${url} → ${res.status()}`);
  return res.json() as Promise<T>;
}

/** Fails if the page scrolls sideways (content wider than the viewport). */
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "page should not scroll horizontally").toBeLessThanOrEqual(1);
}

/** Waits until the page has no API requests in flight, so teardown doesn't race them. */
async function settleRequests(page: Page, inflight: Set<unknown>) {
  const deadline = Date.now() + 30_000;
  while (inflight.size > 0 && Date.now() < deadline) await page.waitForTimeout(100);
}

type Fixtures = {
  /** Fails the test on uncaught page errors or any 5xx response from the app. */
  errorGuard: void;
  /** Tracks in-flight requests so account deletion waits for them. */
  inflight: Set<unknown>;
  /** A signed-in user with the sample wardrobe, deleted after the test. */
  user: TestUser;
  /** A signed-in, onboarded user with an empty wardrobe, deleted after the test. */
  emptyUser: TestUser;
};

export const test = base.extend<Fixtures>({
  errorGuard: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];
      const origin = new URL(baseURL!).origin;
      page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
      page.on("response", (r) => {
        if (r.status() >= 500 && r.url().startsWith(origin)) problems.push(`${r.status()} from ${r.request().method()} ${r.url()}`);
      });
      await use();
      expect(problems, "no server errors or uncaught page errors").toEqual([]);
    },
    { auto: true },
  ],
  inflight: async ({ page }, use) => {
    const set = new Set<unknown>();
    page.on("request", (r) => set.add(r));
    page.on("requestfinished", (r) => set.delete(r));
    page.on("requestfailed", (r) => set.delete(r));
    await use(set);
  },
  user: async ({ page, baseURL, inflight }, use) => {
    const user = await createUser(page, baseURL!);
    await use(user);
    await settleRequests(page, inflight);
    await deleteUser(page.request, baseURL!, user);
  },
  emptyUser: async ({ page, baseURL, inflight }, use) => {
    const user = await createUser(page, baseURL!, { samples: false });
    await use(user);
    await settleRequests(page, inflight);
    await deleteUser(page.request, baseURL!, user);
  },
});

export { expect };
