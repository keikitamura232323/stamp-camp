import { expect, test } from "@playwright/test";

test("正常版のファイル名か", async ({ page }) => {
  await page.goto("/");
  const src = await page.locator("script[type=module]").getAttribute("src");
  expect(src?.startsWith("/assets/index-")).toBe(true);
});
