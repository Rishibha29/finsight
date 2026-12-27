const { test, expect } = require("@playwright/test");

async function openSpend(page) {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("mq2", JSON.stringify({ welcomeSeen: true })));
  await page.reload();
  await page.waitForFunction(() => !document.querySelector("#splash"), null, { timeout: 8000 });
  await page.locator('#nav button[aria-label="Spend"]').click();
}

async function addExpense(page, name, amount, repeat = false) {
  await page.locator('.spend-tabs button[data-view="add"]').click();
  await page.locator("#en").fill(name);
  await page.locator("#ea").fill(String(amount));
  if (repeat) await page.locator("#er").check();
  await page.getByRole("button", { name: "Add expense" }).click();
}

test.describe("FinSight money workflows", () => {
  test("adding, editing and cancelling expenses never overwrites another entry", async ({ page }) => {
    await openSpend(page);
    await addExpense(page, "Movie night", 750);

    await page.locator('.spend-tabs button[data-view="history"]').click();
    await page.locator("#expenseHistoryList").getByRole("button", { name: "Edit" }).click();
    await expect(page.locator("#en")).toHaveValue("Movie night");
    await expect(page.getByRole("button", { name: "Cancel editing" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel editing" }).click();
    await expect(page.getByRole("button", { name: "Cancel editing" })).toBeHidden();

    await addExpense(page, "Groceries test", 1200);
    const entries = await page.evaluate(() => JSON.parse(localStorage.getItem("mq2")).ex);
    expect(entries.filter(entry => entry.k === "India").map(entry => [entry.n, entry.a])).toEqual(
      expect.arrayContaining([["Movie night", 750], ["Groceries test", 1200]])
    );
    expect(entries.filter(entry => entry.k === "India")).toHaveLength(2);
  });

  test("pausing and resuming a repeating expense does not create paused months", async ({ page }) => {
    await openSpend(page);
    await addExpense(page, "Gym", 1000, true);
    const currentMonth = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; });

    const pause = page.locator('[data-repeat-toggle]').filter({ hasText: "Pause" });
    await expect(pause).toBeVisible();
    await pause.click();
    await page.locator('[data-repeat-toggle]').filter({ hasText: "Resume" }).click();

    const recurring = await page.evaluate(() => JSON.parse(localStorage.getItem("mq2")).recurring);
    expect(recurring).toHaveLength(1);
    expect(recurring[0].active).toBe(true);
    expect(recurring[0].lastMonth).toBe(currentMonth);
  });

  test("savings goals stay with their country and goal forms start collapsed", async ({ page }) => {
    await openSpend(page);
    await page.getByRole("button", { name: "Open my savings goals" }).click();
    await page.locator("#goalName").fill("Emergency fund test");
    await page.locator("#goalTarget").fill("60000");
    await page.getByRole("button", { name: "Create savings goal" }).click();

    await expect(page.locator("#app")).toContainText("Emergency fund test");
    await expect(page.locator("#app").locator("details").filter({ hasText: "Add money" }).first()).not.toHaveAttribute("open", "");

    await page.locator("#sel").selectOption("USA");
    await page.getByRole("button", { name: "Open my savings goals" }).click();
    await expect(page.locator("#app")).not.toContainText("Emergency fund test");
    await page.locator("#sel").selectOption("India");
    await page.getByRole("button", { name: "Open my savings goals" }).click();
    await expect(page.locator("#app")).toContainText("Emergency fund test");
  });
});
