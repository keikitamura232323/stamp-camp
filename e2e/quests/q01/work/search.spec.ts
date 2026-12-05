import { expect, test } from "@playwright/test";

// 商品一覧の「価格帯」と「在庫ありのみ」のテスト。
// AIに「商品一覧の絞り込みのテストを書いて」と頼んで出てきた、という設定の例です。
// わざと弱点を入れてあります。このファイルを直してください。

test.describe("商品一覧の絞り込み", () => {
  test("価格帯で絞り込める", async ({ page }) => {
    await page.goto("/");
    await page.locator("aside.filters input[type=number]").nth(0).fill("1000");
    await page.locator("aside.filters input[type=number]").nth(1).fill("5000");

    await expect(page).toHaveURL(/maxPrice=5000/);
    await expect(page.locator(".product-card").first()).toBeVisible();
  });

  test("在庫ありのみにできる", async ({ page }) => {
    await page.goto("/");
    await page.locator("aside.filters > label input[type=checkbox]").check();

    await expect(page).toHaveURL(/inStock=true/);
    await expect(page.locator(".product-card").first()).toBeVisible();
  });
});
