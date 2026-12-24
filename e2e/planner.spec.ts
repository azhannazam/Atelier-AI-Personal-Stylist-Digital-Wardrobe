import { test, expect } from "./fixtures";

test.describe("Weekly planner", () => {
  test("plans the whole week, avoids back-to-back repeats, and records what was worn", async ({ page, user }) => {
    void user;
    await page.goto("/planner");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Plan your week/);

    await page.getByRole("button", { name: "Plan the whole week" }).click();
    await expect(page.getByText("7/7 days planned")).toBeVisible({ timeout: 90_000 });

    // Each day card shows its own outfit; consecutive days shouldn't be the exact same outfit.
    const names = await page.locator('a[aria-label^="View "]:not([aria-label="View outfit"])').filter({ visible: true }).evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
    expect(names.length).toBe(7);
    for (let i = 1; i < names.length; i++) expect(names[i], `day ${i + 1} repeats day ${i}`).not.toBe(names[i - 1]);

    // Mark today's outfit as worn; it then shows in the history tab.
    const today = page.locator("section").filter({ hasText: "· Today" });
    await today.getByRole("button", { name: /Wore it/ }).click();
    await expect(today.getByRole("button", { name: /Undo/ })).toBeVisible();

    await page.getByRole("tab", { name: "Outfit history" }).click();
    await expect(page.locator('main a[href^="/outfits/"]').first()).toBeVisible();
    await expect(page.getByText("No outfits worn yet")).toHaveCount(0);

    // Re-planning a week that already has outfits asks first.
    await page.getByRole("tab", { name: "Week plan" }).click();
    await page.getByRole("button", { name: "Plan the whole week" }).click();
    const confirm = page.getByRole("dialog");
    await expect(confirm.getByText("Some days already have an outfit.")).toBeVisible();
    // "Fill only empty days" on a fully planned week keeps every existing outfit.
    await confirm.getByRole("button", { name: "Fill only empty days" }).click();
    await expect(confirm).toBeHidden();
    await expect(page.getByText("7/7 days planned")).toBeVisible();
    const after = await page.locator('a[aria-label^="View "]:not([aria-label="View outfit"])').filter({ visible: true }).evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
    expect(after).toEqual(names);
  });
});
