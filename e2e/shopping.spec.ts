import { test, expect, originHeader } from "./fixtures";

test.describe("Smart shopping", () => {
  test("suggestions are ranked by outfits unlocked and never show invented prices", async ({ page, user }) => {
    void user;
    await page.goto("/shopping");
    await expect(page.getByText(/Buy smarter, not more/i)).toBeVisible();

    const unlocks = page.getByText(/^Unlocks \d+ new outfits?$/);
    await expect(unlocks.first()).toBeVisible();
    const counts = (await unlocks.allTextContents()).map((t) => Number(t.match(/\d+/)![0]));
    expect(counts.length).toBeGreaterThan(0);
    expect(counts, "ranked from most to fewest outfits unlocked").toEqual([...counts].sort((a, b) => b - a));
    await expect(page.getByText("Best next buy")).toHaveCount(1);

    // No made-up prices: no "RM 89" / "MYR 120" anywhere (this user has no budget set).
    expect(await page.locator("main").innerText()).not.toMatch(/(\b(RM|MYR|USD|SGD)\s?\d|[$€£]\s?\d)/);
    // Illustrations are labelled as such rather than passed off as product photos.
    await expect(page.getByText(/Illustration · not a product photo/i).first()).toBeVisible();
  });

  test("retailer links are real search links that open in a new tab", async ({ page, user }) => {
    void user;
    await page.goto("/shopping");
    await expect(page.getByText(/^Unlocks \d+/).first()).toBeVisible();
    const links = page.locator('main a[target="_blank"][href^="http"]');
    expect(await links.count()).toBeGreaterThan(0);
    for (const href of await links.evaluateAll((els) => els.slice(0, 15).map((e) => (e as HTMLAnchorElement).href))) {
      const url = new URL(href);
      expect(url.protocol).toBe("https:");
      // Tracking parameters are stripped.
      expect(href).not.toMatch(/utm_|gclid|fbclid/);
    }
    for (const rel of await links.evaluateAll((els) => els.slice(0, 15).map((e) => e.getAttribute("rel") ?? ""))) {
      expect(rel).toContain("noopener");
    }
  });

  test("the category filter narrows the suggestions", async ({ page, user }) => {
    void user;
    await page.goto("/shopping");
    await expect(page.getByText(/^Unlocks \d+/).first()).toBeVisible();
    const filtered = page.waitForResponse((r) => r.url().includes("/api/shopping") && r.url().includes("category=shoes") && r.ok());
    await page.getByLabel("Category").selectOption({ label: "Shoes" });
    await filtered;
    await expect(page.getByText(/^Unlocks \d+/).first()).toBeVisible();
    await expect(page.locator("main").getByText(/^(Tops|Bottoms|Outerwear|Accessories|Headwear|Eyewear|Bags) · /)).toHaveCount(0);
    const kinds = await page.locator("main").getByText(/^(Tops|Bottoms|Outerwear|Shoes|Accessories|Headwear|Eyewear|Bags) · /).allTextContents();
    expect(kinds.length).toBeGreaterThan(0);
    for (const k of kinds) expect(k).toMatch(/^Shoes · /);
  });

  test("a budget from the profile is shown, and products still carry no prices", async ({ page, user, baseURL }) => {
    void user;
    const res = await page.request.put("/api/profile", {
      headers: originHeader(baseURL!),
      data: { styles: ["smart-casual", "minimalist"], budgetMin: 50, budgetMax: 120, onboardingCompleted: true },
    });
    expect(res.ok()).toBe(true);
    await page.goto("/shopping");
    await expect(page.getByText(/Your budget:\s*MYR 50.120 per item/)).toBeVisible();
    await expect(page.getByText(/^Unlocks \d+/).first()).toBeVisible();
    // The only money shown is the user's own budget line.
    const text = (await page.locator("main").innerText()).replace(/Your budget[^.]*\./g, "");
    expect(text).not.toMatch(/(\b(RM|MYR|USD|SGD)\s?\d|[$€£]\s?\d)/);
  });
});
