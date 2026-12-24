// Captures the README screenshots and walkthrough video from a running dev server.
// Uses a throwaway demo account filled with the clearly labelled sample wardrobe,
// and deletes that account at the end, so no real user data appears.
//
//   node scripts/capture-readme.mjs [baseUrl] [videoDir]
//
// Screenshots go to docs/media/. The raw .webm walkthrough goes to videoDir
// (default: docs/media/raw, not committed) for conversion to GIF/MP4.
import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";

const BASE = process.argv[2] ?? "http://127.0.0.1:3100";
const OUT = path.resolve("docs/media");
const VIDEO_DIR = path.resolve(process.argv[3] ?? "docs/media/raw");
const PASSWORD = "demo-capture-" + Math.random().toString(36).slice(2, 10);
const EMAIL = `demo-${Date.now()}@example.com`;
const LONG = 180_000;

await fs.mkdir(OUT, { recursive: true });
await fs.mkdir(VIDEO_DIR, { recursive: true });

const browser = await chromium.launch();
const headers = { Origin: BASE };

async function api(ctx, method, url, data) {
  const res = await ctx.request.fetch(BASE + url, { method, headers, data, timeout: LONG });
  if (!res.ok()) throw new Error(`${method} ${url} -> ${res.status()} ${await res.text()}`);
  return res.json();
}

async function settle(page) {
  await page.waitForLoadState("networkidle", { timeout: LONG }).catch(() => undefined);
  await page.waitForTimeout(600);
}

async function shot(page, name, full = false) {
  await settle(page);
  // Let any toast notification fade before capturing.
  await page.waitForFunction(() => !document.querySelector("[aria-live=polite] > *"), null, { timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: full });
  console.log("saved", name);
}

// ---- Set up the demo account (shared cookie jar via storage state) ----
const setup = await browser.newContext();
await api(setup, "POST", "/api/auth/register", { name: "Demo", email: EMAIL, password: PASSWORD });
await api(setup, "PUT", "/api/profile", {
  styles: ["smart-casual", "minimalist", "old-money"],
  defaultOccasion: "casual-day",
  city: "Kuala Lumpur", latitude: 3.139, longitude: 101.6869,
  budgetMin: 50, budgetMax: 400,
  onboardingCompleted: true,
});
await api(setup, "POST", "/api/items/sample");
const state = await setup.storageState();
await setup.close();

try {
  // ---- Desktop screenshots ----
  const desk = await browser.newContext({ storageState: state, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const p = await desk.newPage();
  p.setDefaultTimeout(LONG);

  await p.goto(BASE + "/");
  await shot(p, "today");

  await p.goto(BASE + "/wardrobe");
  await shot(p, "wardrobe");

  await p.goto(BASE + "/stylist");
  await settle(p);
  await p.getByRole("button", { name: "Generate outfits" }).click();
  await p.locator("article").first().waitFor();
  await settle(p);
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot(p, "stylist");

  const { outfits } = await (await p.request.get(BASE + "/api/outfits")).json();
  await p.goto(BASE + "/outfits/" + outfits[0].id);
  await shot(p, "outfit-detail");

  await p.goto(BASE + "/planner");
  await settle(p);
  await p.getByRole("button", { name: "Plan the whole week" }).first().click();
  await p.getByText("Planning your week…").waitFor({ state: "detached" }).catch(() => undefined);
  await p.waitForTimeout(4000);
  await shot(p, "planner");

  await p.goto(BASE + "/shopping");
  await shot(p, "shopping");

  await p.goto(BASE + "/inspiration");
  await shot(p, "inspiration");

  await p.goto(BASE + "/chat");
  await settle(p);
  await p.getByPlaceholder("Ask your stylist anything…").fill("What should I wear to a dinner date tonight?");
  await p.getByRole("button", { name: "Send" }).click();
  await p.getByText("Looking through your wardrobe…").waitFor({ state: "detached" }).catch(() => undefined);
  await shot(p, "chat");
  await desk.close();

  // ---- Mobile screenshots ----
  const mob = await browser.newContext({ storageState: state, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const m = await mob.newPage();
  m.setDefaultTimeout(LONG);
  await m.goto(BASE + "/");
  await shot(m, "mobile-today");
  await m.goto(BASE + "/wardrobe");
  await shot(m, "mobile-wardrobe");
  await mob.close();

  // ---- Walkthrough video ----
  const vid = await browser.newContext({ storageState: state, viewport: { width: 1280, height: 800 }, recordVideo: { dir: VIDEO_DIR, size: { width: 1280, height: 800 } } });
  const v = await vid.newPage();
  v.setDefaultTimeout(LONG);
  const pause = (ms) => v.waitForTimeout(ms);
  await v.goto(BASE + "/");
  await settle(v); await pause(2500);
  await v.getByRole("button", { name: /Generate Another Outfit/ }).click();
  await settle(v); await pause(2500);
  await v.goto(BASE + "/wardrobe");
  await settle(v); await pause(1500);
  await v.mouse.wheel(0, 600); await pause(1500);
  await v.goto(BASE + "/stylist");
  await settle(v); await pause(1000);
  await v.getByRole("button", { name: "Generate outfits" }).click();
  await v.locator("article").first().waitFor();
  await settle(v); await pause(2500);
  await v.mouse.wheel(0, 700); await pause(2500);
  await v.goto(BASE + "/planner");
  await settle(v); await pause(2500);
  await v.goto(BASE + "/shopping");
  await settle(v); await pause(2000);
  await v.mouse.wheel(0, 600); await pause(2000);
  const videoPath = await v.video().path();
  await vid.close();
  console.log("video", videoPath);
} finally {
  // ---- Remove the demo account and its files ----
  const clean = await browser.newContext({ storageState: state });
  await api(clean, "DELETE", "/api/account", { password: PASSWORD, confirm: "DELETE" }).then(
    () => console.log("demo account deleted"),
    (e) => console.error("could not delete demo account:", e.message),
  );
  await clean.close();
  await browser.close();
}
