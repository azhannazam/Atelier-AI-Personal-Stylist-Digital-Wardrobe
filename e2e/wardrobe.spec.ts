import sharp from "sharp";
import { test, expect, apiGet, createUser, deleteUser, originHeader } from "./fixtures";

const itemCards = 'main a[href^="/wardrobe/"]:not([href="/wardrobe/add"]):not([href="/wardrobe/insights"])';

/** A small, valid photo made on the fly (a navy garment shape on a light background). */
async function makePhoto(fill = "#1f2a44"): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800">
    <rect width="600" height="800" fill="#efe9df"/>
    <path d="M180 140 L250 110 Q300 150 350 110 L420 140 L500 260 L440 300 L420 270 L420 680 L180 680 L180 270 L160 300 L100 260 Z" fill="${fill}"/>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}

test.describe("Digital wardrobe", () => {
  test("an empty wardrobe can be filled with the labelled sample wardrobe", async ({ page, emptyUser }) => {
    void emptyUser;
    await page.goto("/wardrobe");
    await page.getByRole("button", { name: "Try with a sample wardrobe" }).click();
    await expect(page.locator(itemCards)).toHaveCount(19);
    await expect(page.getByText("Sample", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("tab", { name: /^All\s*19/ })).toBeVisible();
  });

  test("category tabs and search filter the gallery", async ({ page, user }) => {
    void user;
    await page.goto("/wardrobe");
    await expect(page.locator(itemCards)).toHaveCount(19);

    await page.getByRole("tab", { name: /^Shoes/ }).click();
    await expect(page.getByRole("tab", { name: /^Shoes/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(itemCards)).toHaveCount(2);
    await expect(page.getByText("White sneakers")).toBeVisible();
    await expect(page.getByText("Beige chinos")).toHaveCount(0);

    await page.getByRole("tab", { name: /^All/ }).click();
    await page.getByPlaceholder("Search by name, brand, type or notes").fill("chinos");
    await expect(page.locator(itemCards)).toHaveCount(1);
    await expect(page.getByText("Beige chinos")).toBeVisible();
  });

  test("uploading a photo creates an item that can be confirmed, edited and deleted", async ({ page, emptyUser }) => {
    void emptyUser;
    await page.goto("/wardrobe/add");
    // The gallery input accepts several photos; the camera input takes one.
    await page.locator('input[type="file"][multiple]').setInputFiles({ name: "shirt.jpg", mimeType: "image/jpeg", buffer: await makePhoto() });

    // Once processed, the item waits for review: open it and confirm.
    const review = page.getByRole("button", { name: "Review" }).first();
    await expect(review).toBeVisible({ timeout: 60_000 });
    await review.click();
    await page.getByRole("button", { name: "Confirm item" }).click();

    const { items } = await apiGet<{ items: { id: string; name: string; status: string; imageUrl?: string }[] }>(page.request, "/api/items");
    await expect.poll(async () => (await apiGet<{ items: { status: string }[] }>(page.request, "/api/items")).items[0]?.status).toBe("ready");
    expect(items).toHaveLength(1);
    const item = items[0];

    // The uploaded photo is stored and served back (to its owner only).
    const img = await page.request.get(item.imageUrl!);
    expect(img.status()).toBe(200);
    expect(img.headers()["content-type"]).toMatch(/^image\//);

    // Edit the name on the item page.
    await page.goto(`/wardrobe/${item.id}`);
    const name = page.getByLabel(/^Name/);
    await name.fill("Navy test shirt");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect.poll(async () => (await apiGet<{ items: { name: string }[] }>(page.request, "/api/items")).items[0]?.name).toBe("Navy test shirt");

    // Delete it (the app asks for confirmation first).
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/wardrobe(\?|$)/);
    await expect.poll(async () => (await apiGet<{ items: unknown[] }>(page.request, "/api/items")).items.length).toBe(0);
  });

  test("files that aren't images are rejected", async ({ page, baseURL, emptyUser }) => {
    void emptyUser;
    const res = await page.request.post("/api/items", {
      headers: { Origin: new URL(baseURL!).origin },
      multipart: { file: { name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("this is not an image") } },
    });
    expect(res.status()).toBe(415);
    expect((await res.json()).error).toMatch(/isn't a supported image/);
  });

  test("several uploads can be selected and confirmed together", async ({ page, baseURL, emptyUser }) => {
    void emptyUser;
    type Item = { id: string; name: string; status: string };
    const items = async () => (await apiGet<{ items: Item[] }>(page.request, "/api/items")).items;
    const itemBoxes = page.getByRole("checkbox", { name: /^Select (?!all)/ });

    await page.goto("/wardrobe/add");
    await page.locator('input[type="file"][multiple]').setInputFiles([
      { name: "navy.jpg", mimeType: "image/jpeg", buffer: await makePhoto("#1f2a44") },
      { name: "olive.jpg", mimeType: "image/jpeg", buffer: await makePhoto("#5b6b3a") },
      { name: "rust.jpg", mimeType: "image/jpeg", buffer: await makePhoto("#a2502e") },
      { name: "black.jpg", mimeType: "image/jpeg", buffer: await makePhoto("#151515") },
    ]);
    await expect(itemBoxes).toHaveCount(4, { timeout: 120_000 });
    const confirm = page.getByRole("button", { name: /^Confirm selected/ });
    await expect(confirm).toBeDisabled();
    await expect(page.getByText("0 of 4 selected")).toBeVisible();

    // Pick some: two of the four.
    await itemBoxes.nth(0).check();
    await itemBoxes.nth(1).check();
    await expect(page.getByText("2 of 4 selected")).toBeVisible();
    await confirm.click();
    await expect(page.getByText(/^2 items confirmed/)).toBeVisible();
    await expect(page.getByText("Confirmed", { exact: true })).toHaveCount(2);
    await expect.poll(async () => (await items()).filter((i) => i.status === "ready").length).toBe(2);

    // One of the rest gets confirmed elsewhere (e.g. another tab). Confirming it again here
    // says so honestly and updates the row instead of claiming a success.
    const rust = (await items()).find((i) => /rust/i.test(i.name) && i.status === "review")!;
    expect(rust, "rust upload waiting for review").toBeTruthy();
    const elsewhere = await page.request.post("/api/items/confirm", { headers: originHeader(baseURL!), data: { ids: [rust.id] } });
    expect((await elsewhere.json()).confirmed).toEqual([rust.id]);
    await page.getByRole("checkbox", { name: `Select ${rust.name}` }).check();
    await confirm.click();
    await expect(page.getByText(/already confirmed or removed, so nothing changed/)).toBeVisible();
    await expect(page.getByText("Confirmed", { exact: true })).toHaveCount(3);
    await expect(itemBoxes).toHaveCount(1);

    // The last one is confirmed from the wardrobe's "Needs review" view with Select all.
    await page.goto("/wardrobe?status=review");
    await expect(itemBoxes).toHaveCount(1);
    await page.getByLabel(/^Select all/).check();
    await page.getByRole("button", { name: "Confirm selected (1)" }).click();
    await expect(page.getByText(/^1 item confirmed/)).toBeVisible();
    await expect.poll(async () => (await items()).every((i) => i.status === "ready")).toBe(true);
    await expect(page.getByText("All caught up")).toBeVisible();
    await expect(itemBoxes).toHaveCount(0);
  });

  test("bulk confirm only changes the user's own items and validates input", async ({ page, browser, baseURL, emptyUser }) => {
    void emptyUser;
    // The owner uploads one photo, which waits for review.
    const up = await page.request.post("/api/items", {
      headers: originHeader(baseURL!),
      multipart: { file: { name: "shirt.jpg", mimeType: "image/jpeg", buffer: await makePhoto() } },
    });
    expect(up.ok()).toBe(true);
    const { item } = (await up.json()) as { item: { id: string; status: string } };
    expect(item.status).toBe("review");

    const ctx = await browser.newContext();
    const other = await ctx.newPage();
    const intruder = await createUser(other, baseURL!, { samples: false });
    try {
      const res = await other.request.post("/api/items/confirm", { headers: originHeader(baseURL!), data: { ids: [item.id] } });
      expect(res.status()).toBe(200);
      expect((await res.json()).confirmed).toEqual([]);
      const empty = await other.request.post("/api/items/confirm", { headers: originHeader(baseURL!), data: { ids: [] } });
      expect(empty.status()).toBe(400);
    } finally {
      await deleteUser(other.request, baseURL!, intruder);
      await ctx.close();
    }
    const mine = await apiGet<{ items: { id: string; status: string }[] }>(page.request, "/api/items");
    expect(mine.items.find((i) => i.id === item.id)?.status).toBe("review");
  });
});
