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

  test("appearance choices apply distinct full-page themes", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => !document.querySelector("#splash"), null, { timeout: 8000 });
    const theme = page.locator("#bgs");
    const body = page.locator("body");

    await theme.selectOption("plain");
    await expect(body).toHaveAttribute("data-theme", "plain");
    const plain = await body.evaluate(el => ({
      color: getComputedStyle(el).backgroundColor,
      image: getComputedStyle(el).backgroundImage
    }));
    await expect(page.locator("#bg")).toBeHidden();

    await theme.selectOption("theme");
    await expect(body).toHaveAttribute("data-theme", "theme");
    const themed = await body.evaluate(el => ({
      color: getComputedStyle(el).backgroundColor,
      image: getComputedStyle(el).backgroundImage
    }));
    await expect(page.locator("#bg")).toBeVisible();
    expect(themed.image).not.toBe("none");
    expect(plain.image).toBe("none");

    await theme.selectOption("dark");
    await expect(body).toHaveAttribute("data-theme", "dark");
    const dark = await body.evaluate(el => getComputedStyle(el).backgroundColor);
    expect(dark).toBe("rgb(16, 20, 24)");
    expect(dark).not.toBe(plain.color);
    expect(dark).not.toBe(themed.color);

    await page.locator('#nav button[aria-label="Spend"]').click();
    const card = page.locator("#app .box").first();
    await expect(card).toBeVisible();
    const contrast = await card.evaluate(el => ({
      background: getComputedStyle(el).backgroundColor,
      text: getComputedStyle(el.querySelector("h2, b, label, p, small") || el).color
    }));
    expect(contrast.background).toBe("rgb(27, 34, 43)");
    expect(contrast.text).toBe("rgb(238, 242, 246)");

    await theme.selectOption("theme");
    await expect(body).toHaveAttribute("data-theme", "theme");
    const india = await body.evaluate(el => getComputedStyle(el).backgroundColor);
    expect(india).toBe("rgb(251, 240, 220)");
    expect(await body.evaluate(el => getComputedStyle(el).backgroundImage)).not.toBe("none");
    await page.locator("#sel").selectOption("USA");
    const usa = await body.evaluate(el => getComputedStyle(el).backgroundColor);
    expect(usa).toBe("rgb(232, 240, 248)");
    await page.locator("#sel").selectOption("UK");
    const uk = await body.evaluate(el => getComputedStyle(el).backgroundColor);
    expect(uk).toBe("rgb(243, 236, 223)");
    await page.locator("#sel").selectOption("Japan");
    const japan = await body.evaluate(el => getComputedStyle(el).backgroundColor);
    expect(japan).toBe("rgb(251, 238, 240)");
  });

  test("Play clearly separates quick quizzes from practice games", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => !document.querySelector("#splash"), null, { timeout: 8000 });
    await page.locator('#nav button[aria-label="Play"]').click();
    await expect(page.locator("#quizGrid .game-card")).toHaveCount(4);
    await expect(page.locator("#quizGrid")).toContainText("Scam radar");
    await expect(page.locator("#gameGrid .game-card")).toHaveCount(6);
    await expect(page.locator("#app")).toContainText("no real money involved");
    await page.locator("#quizGrid").getByRole("button", { name: /Scam radar/ }).click();
    await expect(page.locator("#app")).toContainText("CHALLENGE 1 / 3");
  });
});
