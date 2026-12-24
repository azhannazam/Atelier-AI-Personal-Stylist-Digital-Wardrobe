import { test, expect, expectNoHorizontalOverflow } from "./fixtures";

// Runs in the "mobile" project (Pixel 7 viewport, touch).
test.describe("Mobile layout", () => {
  test("the bottom navigation reaches the main pages", async ({ page, user }) => {
    void user;
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
    await expect(nav).toBeVisible();

    await nav.getByRole("link", { name: "Wardrobe" }).click();
    await expect(page).toHaveURL(/\/wardrobe/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/My Wardrobe/);

    await nav.getByRole("link", { name: "Stylist" }).click();
    await expect(page).toHaveURL(/\/stylist/);

    await nav.getByRole("link", { name: "Planner" }).click();
    await expect(page).toHaveURL(/\/planner/);

    await nav.getByRole("link", { name: "Home" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText(/not a virtual try-on/i).first()).toBeVisible();
  });

  test("every main page fits the screen without sideways scrolling", async ({ page, user }) => {
    void user;
    for (const path of ["/", "/wardrobe", "/stylist", "/planner", "/shopping", "/inspiration", "/chat", "/settings", "/profile"]) {
      await test.step(path, async () => {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await page.waitForLoadState("networkidle").catch(() => undefined);
        await expectNoHorizontalOverflow(page);
      });
    }
  });
});
