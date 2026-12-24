import { test, expect } from "./fixtures";

test.describe("Fashion inspiration and Recreate This Look", () => {
  test("search shortcuts open the real sites and Atelier never signs in for you", async ({ page, user }) => {
    void user;
    await page.goto("/inspiration");
    const pinterest = page.getByRole("link", { name: /Pinterest/ }).first();
    await expect(pinterest).toHaveAttribute("target", "_blank");
    expect(await pinterest.getAttribute("href")).toMatch(/^https:\/\/(www\.)?pinterest\.com\/search\//);
    await expect(page.getByText(/never signs in to your accounts/i)).toBeVisible();
  });

  test("a style guide can be recreated from the wardrobe, with honest differences", async ({ page, user }) => {
    void user;
    await page.goto("/inspiration");
    await page.getByRole("tab", { name: "Style guides" }).click();
    await page.getByRole("button", { name: /^Minimalist\b/ }).click();
    await expect(page).toHaveURL(/\/inspiration\//);

    await page.getByRole("button", { name: /Recreate from my wardrobe/ }).click();
    await expect(page.getByRole("heading", { name: /\d+% similar/ })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(/Piece by piece/i)).toBeVisible();
    // Says plainly that it's the closest match, not an exact copy.
    await expect(page.getByText(/not an exact copy/i).first()).toBeVisible();
    expect(await page.locator("main").innerText()).not.toMatch(/(identical|perfect match|exact replica)/i);

    // "Use only my existing wardrobe" re-runs it and drops the shopping suggestions.
    const rerun = page.waitForResponse((r) => r.url().includes("/recreate") && r.request().method() === "POST");
    await page.getByRole("button", { name: /Rather not buy anything\?/ }).click();
    const res = await rerun;
    expect(res.status()).toBe(200);
    expect(JSON.parse(res.request().postData() ?? "{}").modifier).toBe("only-owned");
    await expect(page.getByRole("heading", { name: /\d+% similar/ })).toBeVisible();
    await expect(page.getByText("To get closer to the original")).toHaveCount(0);
  });
});
