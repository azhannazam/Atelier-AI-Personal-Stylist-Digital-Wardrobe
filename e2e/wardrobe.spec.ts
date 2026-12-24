import sharp from "sharp";
import { test, expect, apiGet } from "./fixtures";

const itemCards = 'main a[href^="/wardrobe/"]:not([href="/wardrobe/add"]):not([href="/wardrobe/insights"])';

/** A small, valid photo made on the fly (a navy garment shape on a light background). */
async function makePhoto(): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800">
    <rect width="600" height="800" fill="#efe9df"/>
    <path d="M180 140 L250 110 Q300 150 350 110 L420 140 L500 260 L440 300 L420 270 L420 680 L180 680 L180 270 L160 300 L100 260 Z" fill="#1f2a44"/>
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
});
