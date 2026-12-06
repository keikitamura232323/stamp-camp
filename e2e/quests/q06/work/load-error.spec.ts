import { expect, test } from "./fixtures.ts";

// 商品一覧の「通信に失敗したとき」のテスト。
// AIに「商品一覧のAPIが失敗したときのテストを、page.route で書いて」と頼んで出てきた、という設定の例です。
// わざと弱点を入れてあります。このファイルを直してください。

test.describe("商品一覧の通信の失敗", () => {
  test("通信に失敗すると、商品が表示されない", async ({ page, productListPage }) => {
    await page.route("**/api/products*", (route) => route.fulfill({ status: 500 }));
    await productListPage.goto();

    await expect(productListPage.cards).toHaveCount(0);
  });

  test("通信に失敗すると、エラーか読み込み中が表示される", async ({ page, productListPage }) => {
    await page.route("**/api/products*", (route) => route.abort());
    await productListPage.goto();

    await expect(productListPage.heading).toBeVisible();
    await expect(productListPage.loadError.message.or(productListPage.loading)).toBeVisible();
  });
});
