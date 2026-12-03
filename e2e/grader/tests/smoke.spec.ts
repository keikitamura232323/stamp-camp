import { expect, test } from "./fixtures.ts";

test("トップを開くと商品一覧の見出しが出る", async ({ productListPage }) => {
  await productListPage.goto();
  await expect(productListPage.heading).toBeVisible();
});

test("カートのURLを直接開いても表示できる", async ({ cartPage }) => {
  await cartPage.goto();
  await expect(cartPage.heading).toBeVisible();
});
