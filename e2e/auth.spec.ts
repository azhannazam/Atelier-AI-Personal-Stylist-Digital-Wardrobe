import { test, expect, apiGet, createUser, deleteUser, fakeClientIp, newCredentials, originHeader } from "./fixtures";

test.describe("Sign-up, onboarding and sign-in", () => {
  test("a new user signs up, completes onboarding and reaches the upload page", async ({ page, baseURL }) => {
    const user = newCredentials();
    await page.setExtraHTTPHeaders({ "X-Forwarded-For": fakeClientIp() });
    try {
      await page.goto("/register");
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
