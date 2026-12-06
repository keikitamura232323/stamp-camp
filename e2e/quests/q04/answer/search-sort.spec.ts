// q04 の模範解答。work/ に置くときは、読み込み先を ./fixtures.ts に変えてください。
import { expect, test } from "../work/fixtures.ts";

test.describe("商品一覧の検索と並び替え", () => {
  test("商品名で探せる", async ({ productListPage }) => {
    await productListPage.goto();
    await productListPage.search("ランタン");

    // 件数の表示が「2件」になるまで待ってから、中身を確かめる
    await expect(productListPage.resultCount).toHaveText("2件");
    await expect(productListPage.cards).toHaveCount(2);
    await expect(productListPage.card("LEDランタン")).toBeVisible();
    await expect(productListPage.card("オイルランタン")).toBeVisible();
  });

  test("価格の高い順に並ぶ", async ({ productListPage }) => {
    await productListPage.goto();
    await productListPage.category("灯り").check();
    await productListPage.sort.selectOption("price_desc");

    // 並び順そのものを、ロケーターのまま確かめる（その順に並ぶまで待つ）。
    // 桁の数がちがう価格（6,800円と980円など）を混ぜると、数としての比べ方を確かめられる
    await expect(productListPage.prices).toHaveText([
      "6,800円",
      "3,480円",
      "2,980円",
      "1,985円",
      "980円",
      "480円",
    ]);
  });
});
