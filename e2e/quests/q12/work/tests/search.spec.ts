import { expect, test } from "../fixtures.ts";

// CI から流すための、小さなテスト。自分で書いたテストを足してもかまいません。

test("名前で検索すると、名前に含む品だけが出る", async ({ productListPage }) => {
  await productListPage.goto();
  await productListPage.search("ランタン");

  await expect(productListPage.resultCount).toHaveText("2件");
  await expect(productListPage.card("LEDランタン")).toBeVisible();
  await expect(productListPage.card("オイルランタン")).toBeVisible();
});
