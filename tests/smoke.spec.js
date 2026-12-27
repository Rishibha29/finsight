const { test, expect } = require("@playwright/test");

test.describe("FinSight browser smoke tests", () => {
  test("shows the first-visit welcome and lets users skip it", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => !document.querySelector("#splash"), null, { timeout: 8000 });
    await expect(page.locator("#app")).toContainText("Your money, made clearer.");
    await expect(page.getByRole("button", { name: "Show me around" })).toBeVisible();
    await page.getByRole("button", { name: "Show me around" }).click();
    await expect(page.locator("#app")).toContainText("Your money at a glance");
    await expect(page.locator("#app")).toContainText("1 of 6");
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.locator("#app")).toContainText("Build money knowledge");
    await page.getByRole("button", { name: "Skip tour" }).click();
    await expect(page.locator("#app")).toContainText("Your money, made clearer.");
  });

  test("loads the app and renders every main section", async ({ page }) => {
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));

    await page.goto("/");
    await page.waitForFunction(() => !document.querySelector("#splash"), null, { timeout: 8000 });

    await expect(page.locator("#app")).toBeVisible();
    await expect(page.locator("#nav button")).toHaveCount(6);

    const sections = [
      ["Home", "home"],
      ["Learn", "learn"],
      ["Spend", "spend"],
      ["Play", "play"],
      ["News", "news"],
      ["Account", "me"]
    ];

    for (const [label, key] of sections) {
      const navButton = page.locator(`#nav button[aria-label="${label}"]`);
      await navButton.click();
      await expect(navButton).toHaveAttribute("aria-current", "page");
      await expect(page.locator("#app")).not.toBeEmpty();
      await expect(page.locator("#app")).toContainText(/\S/);
      expect(await page.locator("#nav button.on").count()).toBe(1);
    }

    expect(pageErrors, "browser runtime errors").toEqual([]);
  });

  test("learn and play sections expose their beginner activities", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => !document.querySelector("#splash"), null, { timeout: 8000 });

    await page.locator('#nav button[aria-label="Learn"]').click();
    await expect(page.locator("#app")).toContainText("Learn money");
    await expect(page.locator("#app")).toContainText("Start with finance lessons");

    await page.getByRole("button", { name: /Start with finance lessons/ }).click();
    await expect(page.locator("#app")).toContainText(/Finance basics|Level 1/);

    await page.locator('#nav button[aria-label="Play"]').click();
    await expect(page.locator("#gameGrid")).toBeVisible();
    await expect(page.locator("#gameGrid")).toContainText("Money moments");
    await expect(page.locator("#gameGrid")).toContainText("Practice market");
  });

  test("country selector switches the app theme without breaking navigation", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => !document.querySelector("#splash"), null, { timeout: 8000 });

    const country = page.locator("#sel");
    await expect(country).toBeVisible();
    await country.selectOption("USA");
    await expect(country).toHaveValue("USA");
    await expect(page.locator("#app")).toBeVisible();
    await page.locator('#nav button[aria-label="Learn"]').click();
    await expect(page.locator("#app")).toContainText("Learn money");
  });

  test("account page explains local data and backup controls", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => !document.querySelector("#splash"), null, { timeout: 8000 });
    await page.locator('#nav button[aria-label="Account"]').click();

    await expect(page.locator("#app")).toContainText("Your data and privacy");
    await expect(page.locator("#app")).toContainText("Download my FinSight backup");
    await expect(page.locator("#app")).toContainText("Privacy policy");
    await expect(page.locator("#app")).toContainText("Terms of use");
  });
});
