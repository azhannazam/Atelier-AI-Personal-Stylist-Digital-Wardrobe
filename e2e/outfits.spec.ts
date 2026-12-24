import type { Locator, Page } from "@playwright/test";
import { test, expect, apiGet, createUser, deleteUser } from "./fixtures";

interface OutfitDTO { id: string; name: string; saved: boolean; rating: number | null; items: { id: string; name: string }[] }

/** The wardrobe item ids shown in an outfit card, as a sorted, comparable string. */
async function itemSet(card: Locator) {
  const hrefs = await card.locator('a[href^="/wardrobe/"]').evaluateAll((els) => els.map((e) => e.getAttribute("href")!));
  return [...new Set(hrefs)].sort().join(",");
}

function waitForGenerate(page: Page) {
  return page.waitForResponse((r) => r.url().includes("/api/outfits/generate") && r.request().method() === "POST" && r.ok());
}

test.describe("Outfits", () => {
  test("Today shows an explained outfit, and Generate Another / Surprise Me replace it", async ({ page, user }) => {
    void user;
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Good (morning|afternoon|evening)/);
    const main = page.locator("article").first();
    await expect(main.getByText(/why it works/i)).toBeVisible();
    await expect(page.getByText(/not a virtual try-on/i).first()).toBeVisible();

    const before = await itemSet(main);
    expect(before).not.toBe("");
    const gen = waitForGenerate(page);
    await page.getByRole("button", { name: /Generate Another Outfit/ }).click();
    const { outfits } = await (await gen).json() as { outfits: OutfitDTO[] };
    expect(outfits.length, "generate returned a new outfit").toBeGreaterThan(0);
    await expect.poll(() => itemSet(page.locator("article").first())).not.toBe(before);
    // The previous outfit moves to "Other options for today".
    await expect(page.getByRole("heading", { name: "Other options for today" })).toBeVisible();

    const afterAnother = await itemSet(page.locator("article").first());
    const surprise = waitForGenerate(page);
    await page.getByRole("button", { name: /Surprise Me/ }).click();
    expect(((await (await surprise).json()) as { outfits: OutfitDTO[] }).outfits.length).toBeGreaterThan(0);
    await expect.poll(() => itemSet(page.locator("article").first())).not.toBe(afterAnother);
  });

  test("disliking Today's outfit swaps in a different one, and Wear today logs it", async ({ page, user }) => {
    void user;
    await page.goto("/");
    const main = page.locator("article").first();
    await expect(main.getByText(/why it works/i)).toBeVisible();
    const before = await itemSet(main);

    const gen = waitForGenerate(page);
    await main.getByRole("button", { name: "Dislike", exact: true }).click();
    await gen;
    await expect.poll(() => itemSet(page.locator("article").first())).not.toBe(before);

    const wearing = page.locator("article").first();
    const worn = page.waitForResponse((r) => /\/api\/outfits\/[^/]+\/wear$/.test(r.url()) && r.ok());
    await wearing.getByRole("button", { name: /Wear today/ }).click();
    await worn;
    const { history } = await apiGet<{ history: { outfit: OutfitDTO }[] }>(page.request, "/api/history");
    expect(history).toHaveLength(1);
  });

  test("the stylist generates outfits that can be liked, saved, opened, swapped and improved", async ({ page, user }) => {
    void user;
    await page.goto("/stylist");
    await page.getByRole("button", { name: "Generate outfits" }).click();
    const first = page.locator("article").first();
    await expect(first).toBeVisible();
    await expect(first.getByText(/why it works/i)).toBeVisible();
    await expect(first.getByText(/Match \d+/)).toBeVisible();

    const like = first.getByRole("button", { name: "Like", exact: true });
    await like.click();
    await expect(like).toHaveAttribute("aria-pressed", "true");
    await first.getByRole("button", { name: /^Save$/ }).click();
    await expect(first.getByRole("button", { name: /^Saved$/ })).toBeVisible();

    const { outfits } = await apiGet<{ outfits: OutfitDTO[] }>(page.request, "/api/outfits?saved=1");
    expect(outfits).toHaveLength(1);
    expect(outfits[0].rating, "the like was stored").toBe(1);
    expect(outfits[0].saved).toBe(true);

    // It appears under Saved outfits.
    await page.getByRole("tab", { name: /Saved outfits/ }).click();
    const savedCard = page.locator(`main a[href="/outfits/${outfits[0].id}"]`);
    await expect(savedCard).toBeVisible();

    // Open it and swap one piece for another from the wardrobe.
    await savedCard.click();
    await expect(page).toHaveURL(new RegExp(`/outfits/${outfits[0].id}$`));
    const before = outfits[0].items.map((i) => i.id).sort();
    await page.getByRole("button", { name: /Swap item/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: /^Replace / }).first().click();
    await expect(dialog.getByText("Finding options…")).toHaveCount(0);
    await dialog.getByRole("button", { name: /^Swap in / }).first().click();
    await expect(dialog).toBeHidden();

    // The edited version takes the original's place in Saved outfits; the original record is kept.
    await expect(page).not.toHaveURL(new RegExp(`/outfits/${outfits[0].id}$`));
    const editedId = page.url().split("/outfits/")[1];
    const edited = await apiGet<{ outfit: OutfitDTO }>(page.request, `/api/outfits/${editedId}`);
    expect(edited.outfit.items.map((i) => i.id).sort().join(",")).not.toBe(before.join(","));
    expect(edited.outfit.saved, "edited outfit stays saved").toBe(true);
    await expect(page.getByRole("button", { name: /^Saved$/ })).toBeVisible();
    const original = await apiGet<{ outfit: OutfitDTO }>(page.request, `/api/outfits/${outfits[0].id}`);
    expect(original.outfit.items.map((i) => i.id).sort()).toEqual(before);
    expect(original.outfit.saved).toBe(false);
    const savedNow = await apiGet<{ outfits: OutfitDTO[] }>(page.request, "/api/outfits?saved=1");
    expect(savedNow.outfits.map((x) => x.id)).toEqual([editedId]);

    // Swapping the piece back returns to the original combination: the address follows the
    // outfit being shown, it's still saved after a reload, and no duplicate is saved.
    const removed = outfits[0].items.find((i) => !edited.outfit.items.some((e) => e.id === i.id))!;
    const added = edited.outfit.items.find((i) => !outfits[0].items.some((e) => e.id === i.id))!;
    await page.getByRole("button", { name: /Swap item/ }).click();
    await dialog.getByRole("button", { name: `Replace ${added.name}` }).click();
    await expect(dialog.getByText("Finding options…")).toHaveCount(0);
    await dialog.getByRole("button", { name: `Swap in ${removed.name}` }).click();
    await expect(dialog).toBeHidden();
    await expect(page).not.toHaveURL(new RegExp(`/outfits/${editedId}$`));
    const backId = page.url().split("/outfits/")[1];
    const back = await apiGet<{ outfit: OutfitDTO }>(page.request, `/api/outfits/${backId}`);
    expect(back.outfit.items.map((i) => i.id).sort()).toEqual(before);
    expect(back.outfit.saved).toBe(true);
    await page.reload();
    await expect(page.getByRole("button", { name: /^Saved$/ })).toBeVisible();
    const savedAfterBack = await apiGet<{ outfits: OutfitDTO[] }>(page.request, "/api/outfits?saved=1");
    expect(savedAfterBack.outfits.map((x) => x.id)).toEqual([backId]);

    // Improve: either a changed outfit with "What changed", or an honest "no better version".
    const improved = page.waitForResponse((r) => /\/api\/outfits\/[^/]+\/improve$/.test(r.url()));
    await page.getByRole("button", { name: /^Improve/ }).click();
    await page.getByRole("button", { name: "Make it more formal" }).click();
    const res = await improved;
    expect(res.status()).toBe(200);
    const body = (await res.json()) as { changes: string[]; message?: string };
    if (body.changes.length) {
      await expect(page.getByText("What changed")).toBeVisible();
      // Improving a saved outfit keeps it saved too.
      const afterImprove = await apiGet<{ outfits: OutfitDTO[] }>(page.request, "/api/outfits?saved=1");
      expect(afterImprove.outfits).toHaveLength(1);
      expect(afterImprove.outfits[0].id).toBe((body as unknown as { outfit: OutfitDTO }).outfit.id);
    } else expect(body.message ?? "").not.toBe("");
  });

  test("another user's outfit can't be opened", async ({ page, browser, baseURL, user }) => {
    void user;
    await page.goto("/stylist");
    await page.getByRole("button", { name: "Generate outfits" }).click();
    await expect(page.locator("article").first()).toBeVisible();
    const { outfits } = await apiGet<{ outfits: OutfitDTO[] }>(page.request, "/api/outfits");
    const id = outfits[0].id;

    const ctx = await browser.newContext();
    const other = await ctx.newPage();
    const intruder = await createUser(other, baseURL!, { samples: false });
    try {
      expect((await other.request.get(`/api/outfits/${id}`)).status()).toBe(404);
      const res = await other.goto(`/outfits/${id}`);
      expect(res?.status()).toBe(404);
    } finally {
      await deleteUser(other.request, baseURL!, intruder);
      await ctx.close();
    }
  });
});
