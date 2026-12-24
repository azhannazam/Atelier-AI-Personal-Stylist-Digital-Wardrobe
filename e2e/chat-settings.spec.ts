import { test, expect, apiGet } from "./fixtures";

test.describe("AI chat", () => {
  test("explains clearly when the local AI isn't running", async ({ page, user }) => {
    void user;
    const status = await apiGet<{ text: boolean }>(page.request, "/api/ai/status");
    test.skip(status.text, "Local AI is running on this server, so the unavailable notice won't show.");
    await page.goto("/chat");
    await expect(page.getByText(/runs on a local AI model, which isn.t available right now/i)).toBeVisible();
    await expect(page.getByPlaceholder("Ask your stylist anything…")).toBeVisible();
    // The suggested starter questions are disabled until the AI is available.
    await expect(page.getByRole("button", { name: "What goes well with my beige chinos?" })).toBeDisabled();
  });

  test("answers an outfit question with outfits from the wardrobe (when the local AI is running)", async ({ page, user }) => {
    void user;
    const status = await apiGet<{ text: boolean }>(page.request, "/api/ai/status");
    test.skip(!status.text, "Local AI isn't running on this server (the default test server turns it off).");
    test.setTimeout(240_000);
    await page.goto("/chat");
    await page.getByPlaceholder("Ask your stylist anything…").fill("What should I wear to the office tomorrow?");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("Looking through your wardrobe…")).toHaveCount(0, { timeout: 200_000 });
    await expect(page.locator('main a[href^="/outfits/"]').first()).toBeVisible();
  });
});

test.describe("Settings, privacy and account deletion", () => {
  test("training consent is off by default and can be toggled", async ({ page, user }) => {
    void user;
    await page.goto("/settings");
    const consent = page.getByRole("checkbox", { name: /improve the AI models/i });
    await expect(consent).not.toBeChecked();
    const consentOnServer = async () => (await apiGet<{ user: { trainingConsent: boolean } }>(page.request, "/api/me")).user.trainingConsent;
    expect(await consentOnServer()).toBe(false);
    // The checkbox updates once the server has saved the change.
    await consent.click();
    await expect(consent).toBeChecked();
    await expect.poll(consentOnServer).toBe(true);
    await expect(consent).toBeEnabled();
    await consent.click();
    await expect(consent).not.toBeChecked();
    await expect.poll(consentOnServer).toBe(false);
  });

  test("exports the user's data as JSON", async ({ page, user }) => {
    await page.goto("/settings");
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: /export|download/i }).first().click();
    const file = await download;
    const path = await file.path();
    const json = JSON.parse(await (await import("node:fs/promises")).readFile(path!, "utf8"));
    expect(JSON.stringify(json)).toContain(user.email);
    expect(JSON.stringify(json)).not.toContain("passwordHash");
  });

  test("deleting the account needs the password and removes everything", async ({ page, user, baseURL }) => {
    await page.goto("/settings");
    await page.getByRole("button", { name: "Delete account" }).click();
    const dialog = page.getByRole("dialog");
    const confirm = dialog.getByRole("button", { name: "Delete forever" });

    await dialog.getByLabel("Password").fill("wrong-password");
    await expect(confirm).toBeDisabled();                       // "DELETE" not typed yet
    await dialog.getByLabel('Type "DELETE" to confirm').fill("DELETE");
    await confirm.click();
    await expect(dialog.getByText(/password is incorrect/i)).toBeVisible();
    await expect(page).toHaveURL(/\/settings/);

    await dialog.getByLabel("Password").fill(user.password);
    await confirm.click();
    await expect(page).toHaveURL(/\/login/);

    // The account is gone: signing in fails.
    const res = await page.request.post("/api/auth/login", { data: { email: user.email, password: user.password }, headers: { Origin: new URL(baseURL!).origin } });
    expect(res.status()).toBe(401);
  });
});
