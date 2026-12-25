import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end browser tests for Atelier's main flows (see e2e/).
 *
 *   npm run test:e2e        builds the app, starts it on port 3102 with the local AI
 *                           turned off (fast and repeatable), and runs every test.
 *   E2E_BASE_URL=http://localhost:3100 npm run test:e2e:only
 *                           runs against a server that is already running instead. That
 *                           server keeps its normal sign-up limit (30 per hour), so it
 *                           allows about one run per hour.
 *
 * Every test creates its own throwaway account (e2e-…@example.com) and deletes it
 * afterwards, so the suite never touches real users' data.
 */
const PORT = Number(process.env.E2E_PORT ?? 3102);
const external = process.env.E2E_BASE_URL;
const baseURL = external ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  globalTeardown: "./e2e/global-teardown.ts",
  timeout: 120_000,
  expect: { timeout: 30_000 },
  fullyParallel: true,
  workers: process.env.CI ? 1 : 2,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    navigationTimeout: 60_000,
    actionTimeout: 30_000,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } }, testIgnore: /mobile\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: external
    ? undefined
    : {
        command: `node node_modules/next/dist/bin/next start --port ${PORT}`,
        url: `${baseURL}/login`,
        timeout: 120_000,
        // Always a fresh server, so the settings below are guaranteed to apply.
        reuseExistingServer: false,
        // Deterministic runs: no Ollama calls and no background-removal service.
        // TRUST_PROXY lets each test account sign up from its own (made-up) address, so
        // repeated runs don't hit the 30-sign-ups-per-hour limit. Only this test server sets it.
        // INVITE_ONLY matches how the app is shared: every test sign-up uses a fresh invite.
        env: { AI_ENABLED: "false", BG_REMOVAL_URL: "", TRUST_PROXY: "true", INVITE_ONLY: "true" },
      },
});
