import { expect, test } from "@playwright/test";

test("triages the seed, filters the assigned queue, and creates a valid request", async ({ page }) => {
  await page.goto("/");
  const table = page.getByRole("table", { name: "Operations requests" });
  await expect(table.getByRole("row")).toHaveCount(10);
  await expect(table.getByText("Awaiting assignment")).toHaveCount(9);

  await page.getByRole("button", { name: "Run assignment" }).click();
  await expect(page.getByText("6 newly assigned")).toBeVisible();
  await expect(table.getByRole("row", { name: /Production API timeout/ })).toContainText("Dev");
  await expect(table.getByRole("row", { name: /Dashboard layout broken/ })).toContainText("Anika");
  await expect(table.getByRole("row", { name: /Daily export failing/ })).toContainText("Mira");
  await expect(table.getByRole("row", { name: /Security review request/ })).toContainText("No agent has this skill");
  await expect(table.getByRole("row", { name: /API retry handling/ })).toContainText("Insufficient capacity");

  if (process.env.QUICKOPS_SCREENSHOTS === "1") {
    await page.screenshot({ path: "screenshots/queue-desktop.png", fullPage: true });
  }
  for (const width of [820, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.getByRole("button", { name: "Run assignment" })).toBeVisible();
    await expect(table.getByText("No agent has this skill")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  if (process.env.QUICKOPS_SCREENSHOTS === "1") {
    await page.screenshot({ path: "screenshots/queue-mobile.png", fullPage: true });
  }

  await page.getByRole("button", { name: "Run assignment" }).click();
  await expect(page.getByText("0 newly assigned")).toBeVisible();
  await expect(table.getByText("Assigned", { exact: true })).toHaveCount(6);

  await page.getByLabel("Priority filter").selectOption("1");
  await page.getByLabel("Assignment filter").selectOption("unassigned");
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table.getByText("Security review request")).toBeVisible();
  await page.getByLabel("Priority filter").selectOption("3");
  await expect(page.getByText("No requests match these filters.")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(table.getByRole("row")).toHaveCount(10);

  const title = page.getByLabel("Request title");
  await title.fill("ab");
  await page.getByRole("button", { name: "Create request" }).click();
  await expect(page.getByText("Title must contain at least 3 characters.")).toBeVisible();
  await expect(title).toHaveValue("ab");
  await title.fill("Check API metrics");
  await page.getByRole("button", { name: "Create request" }).click();
  await expect(page.getByText("Request created.")).toBeVisible();
  await expect(table.getByRole("row", { name: /Check API metrics/ })).toContainText("Awaiting assignment");
  await expect(title).toHaveValue("");
});

test("returns useful JSON for malformed and invalid API payloads", async ({ request }) => {
  const malformed = await request.post("/api/requests", {
    headers: { "Content-Type": "application/json" }, data: Buffer.from("{"),
  });
  expect(malformed.status()).toBe(400);
  expect(await malformed.json()).toEqual({ error: "Send a valid JSON request body." });

  const invalid = await request.post("/api/requests", {
    data: { title: "x", priority: "1", skill: "other", effortPoints: 0 },
  });
  expect(invalid.status()).toBe(400);
  expect(await invalid.json()).toMatchObject({
    fieldErrors: { title: expect.any(Array), priority: expect.any(Array), skill: expect.any(Array), effortPoints: expect.any(Array) },
  });
});
