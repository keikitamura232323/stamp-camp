import { expect, test } from "@playwright/test";

test("待ってから文字を比べる", async ({ page }) => {
  await page.goto("/items/7");
  await page.getByRole("button", { name: "カートに追加" }).click();
  await page.waitForTimeout(100);
  expect(await page.locator(".cart-badge").textContent()).toBe("1");
});
