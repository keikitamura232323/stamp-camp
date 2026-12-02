import { expect, test } from "@playwright/test";

test("トップを開くと商品一覧の見出しが出る", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "商品一覧" })).toBeVisible();
});

test("カートのURLを直接開いても表示できる", async ({ page }) => {
  await page.goto("/cart");
  await expect(page.getByRole("heading", { name: "カート" })).toBeVisible();
});
