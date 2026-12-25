import { createTestInvite } from "./db";
import { test, expect, apiGet, createUser, deleteUser, fakeClientIp, newCredentials, originHeader } from "./fixtures";

test.describe("Sign-up, onboarding and sign-in", () => {
  test("a new user signs up with an invite link, completes onboarding and reaches the upload page", async ({ page, baseURL }) => {
    const user = newCredentials();
    const code = await createTestInvite();
    await page.setExtraHTTPHeaders({ "X-Forwarded-For": fakeClientIp() });
    try {
      await page.goto(`/register?invite=${encodeURIComponent(code)}`);
      const invite = page.getByLabel("Invite code");
      // The test server is invite-only; a server given via E2E_BASE_URL may not be.
      if (!process.env.E2E_BASE_URL || (await invite.count())) await expect(invite).toHaveValue(code);
      await page.getByLabel("Your name").fill(user.name);
      await page.getByLabel("Email").fill(user.email);
      await page.getByLabel("Password").fill(user.password);
      await page.getByRole("button", { name: /create|sign up/i }).click();

      await expect(page).toHaveURL(/\/onboarding/);
      await page.getByRole("button", { name: "Smart Casual", exact: true }).click();
      await page.getByRole("button", { name: "Minimalist", exact: true }).click();
      await expect(page.getByRole("button", { name: "Smart Casual", exact: true })).toHaveAttribute("aria-pressed", "true");
      for (let i = 0; i < 3; i++) await page.getByRole("button", { name: /^Continue/ }).click();
      await page.getByRole("button", { name: /Finish & add my clothes/ }).click();

      await expect(page).toHaveURL(/\/wardrobe\/add/);
      const { profile } = await apiGet<{ profile: { styles: string[]; onboardingCompleted: boolean } }>(page.request, "/api/me");
      expect(profile.onboardingCompleted).toBe(true);
      expect(profile.styles).toEqual(expect.arrayContaining(["smart-casual", "minimalist"]));
      // The saved profile is used from now on: opening Home no longer redirects to onboarding.
      await page.goto("/");
      await expect(page).toHaveURL(/\/$/);
    } finally {
      await deleteUser(page.request, baseURL!, user);
    }
  });

  test("sign-up needs a valid, unused, unexpired invite", async ({ page, baseURL }) => {
    await page.goto("/register");
    if (process.env.E2E_BASE_URL) test.skip(!(await page.getByLabel("Invite code").count()), "This server isn't invite-only (INVITE_ONLY is off).");
    else await expect(page.getByLabel("Invite code")).toBeVisible();
    await page.setExtraHTTPHeaders({ "X-Forwarded-For": fakeClientIp() });
    const register = (body: object) =>
      page.request.post("/api/auth/register", { data: body, headers: originHeader(baseURL!), failOnStatusCode: false });

    // In the form: no code, then a made-up code.
    const stranger = newCredentials();
    await page.getByLabel("Your name").fill(stranger.name);
    await page.getByLabel("Email").fill(stranger.email);
    await page.getByLabel("Password").fill(stranger.password);
    await page.getByRole("button", { name: /create|sign up/i }).click();
    await expect(page.locator("form").getByRole("alert")).toContainText("invite-only");
    await page.getByLabel("Invite code").fill("ATL-2222-3333-4444");
    await page.getByRole("button", { name: /create|sign up/i }).click();
    await expect(page.locator("form").getByRole("alert")).toContainText("isn't valid");
    // The invite field is flagged and focused so the person knows what to fix.
    await expect(page.getByLabel("Invite code")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Invite code")).toBeFocused();
    await expect(page.getByLabel("Invite code")).toHaveAccessibleDescription(/ATL-XXXX/);

    // An over-long code from a link is trimmed to the field's limit, and gets the friendly message.
    await page.goto(`/register?invite=${"A".repeat(100)}`);
    await expect(page.getByLabel("Invite code")).toHaveValue("A".repeat(40));
    const tooLong = await register({ ...newCredentials(), inviteCode: "A".repeat(60) });
    expect(await tooLong.text()).toContain("isn't valid");
    await expect(page).toHaveURL(/\/register/);

    // Expired codes are refused, and a code can't be used twice. Without a valid code the
    // API doesn't reveal whether an email already has an account.
    const expired = await register({ ...newCredentials(), inviteCode: await createTestInvite({ expired: true }) });
    expect(expired.status()).toBe(403);

    const first = newCredentials();
    const code = await createTestInvite();
    const ok = await register({ ...first, inviteCode: code.toLowerCase().replace(/-/g, " ") }); // case and spacing don't matter
    expect(ok.status()).toBe(200);
    try {
      await page.context().clearCookies();
      const reuse = await register({ ...newCredentials(), inviteCode: code });
      expect(reuse.status()).toBe(403);
      const probe = await register({ ...first, inviteCode: "ATL-2222-3333-4444" });
      expect(probe.status()).toBe(403);
      expect(await probe.text()).not.toContain("already exists");
      // Nobody was created by the refused attempts.
      const login = await page.request.post("/api/auth/login", { data: { email: stranger.email, password: stranger.password }, headers: originHeader(baseURL!), failOnStatusCode: false });
      expect(login.status()).toBe(401);
      await page.request.post("/api/auth/login", { data: { email: first.email, password: first.password }, headers: originHeader(baseURL!) });
    } finally {
      await deleteUser(page.request, baseURL!, first);
    }
  });

  test("signed-out visitors are sent to the login page", async ({ page }) => {
    for (const path of ["/", "/wardrobe", "/planner", "/settings"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login/);
    }
    const api = await page.request.get("/api/items");
    expect(api.status()).toBe(401);
  });

  test("a wrong password is rejected, the right one signs in, and sign out works", async ({ browser, baseURL }) => {
    // Create the account in its own context, then sign in from a fresh one.
    const setup = await browser.newContext();
    const user = await createUser(await setup.newPage(), baseURL!, { samples: false });
    await setup.close();

    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    try {
      await page.goto("/login");
      await page.getByLabel("Email").fill(user.email);
      await page.getByLabel("Password").fill("not-the-password");
      await page.getByRole("button", { name: /sign in|log in/i }).click();
      await expect(page.getByText(/email or password is incorrect/i)).toBeVisible();
      await expect(page).toHaveURL(/\/login/);

      await page.getByLabel("Password").fill(user.password);
      await page.getByRole("button", { name: /sign in|log in/i }).click();
      await expect(page).toHaveURL(/\/$|\/wardrobe/);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      await page.getByRole("button", { name: /sign out/i }).filter({ visible: true }).first().click();
      await expect(page).toHaveURL(/\/login/);
      await page.goto("/wardrobe");
      await expect(page).toHaveURL(/\/login/);

      // Sign back in through the API so the account can be cleaned up.
      await page.request.post("/api/auth/login", { data: { email: user.email, password: user.password }, headers: originHeader(baseURL!) });
    } finally {
      await deleteUser(page.request, baseURL!, user);
      await ctx.close();
    }
  });

  test("API writes from another site are refused (CSRF)", async ({ page, baseURL }) => {
    const user = await createUser(page, baseURL!, { samples: false });
    try {
      const res = await page.request.post("/api/items/sample", { headers: { Origin: "https://evil.example" } });
      expect(res.status()).toBe(403);
    } finally {
      await deleteUser(page.request, baseURL!, user);
    }
  });
});
