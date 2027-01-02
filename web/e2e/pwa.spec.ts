import type { Page } from "@playwright/test";

import { expect, test } from "./test.ts";

const write = async (page: Page, text: string) => {
  await page.getByRole("button", { name: "New note without recording" }).click();
  await page.getByRole("textbox", { name: "Note" }).fill(text);
  // The list comes from Rust.
  await expect(page.getByRole("navigation", { name: "Notes" })).toContainText(text);
};

test("works offline after the first visit", async ({ context, page }) => {
  await page.goto("./");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);

  await page.goto("./?from=offline");
  await write(page, "Call the plumber");
});

test("can be installed", async ({ context, page }) => {
  await page.goto("./");
  await page.evaluate(() => navigator.serviceWorker.ready);
  const devtools = await context.newCDPSession(page);
  const { installabilityErrors } = await devtools.send("Page.getInstallabilityErrors");
  // Playwright's browser contexts are always incognito.
  expect(installabilityErrors.map(({ errorId }) => errorId)).toEqual(["in-incognito"]);
});

test("has no development tools", async ({ page }) => {
  await page.goto("./?mock=library");
  await write(page, "Call the plumber");
  await expect(page.getByRole("navigation", { name: "Notes" })).not.toContainText("Renovation");
});
