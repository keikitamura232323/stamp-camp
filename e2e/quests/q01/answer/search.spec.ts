// q01 の模範解答。work/search.spec.ts と入れ替えて使う形です（読み込み先だけ ../work/ になっています）。
import { expect, test } from "../work/fixtures.ts";

test.describe("商品一覧の絞り込み", () => {
  test("価格帯は、下限と上限ちょうどの品も含む", async ({ productListPage }) => {
    await productListPage.goto("?sort=price_asc");
    await productListPage.setPriceRange(1000, 5000);

    // 件数は、新しい結果が出たときにだけ変わる。先に件数を確かめて、古い一覧で通ってしまうのを防ぐ
    await expect(productListPage.resultCount).toHaveText("18件");
    // 安い順なので、先頭が下限ちょうど、最後が上限ちょうどの品になる
    await expect(productListPage.prices.first()).toHaveText("1,000円");
    await expect(productListPage.prices.last()).toHaveText("5,000円");
    await expect(productListPage.card("寝袋")).toBeVisible();
  });

  test("在庫ありのみにすると、在庫切れの品が出ない", async ({ productListPage }) => {
    await productListPage.goto();
    await expect(productListPage.card("ハンモック")).toBeVisible();

    await productListPage.inStockOnly.check();

    await expect(productListPage.resultCount).toHaveText("26件");
    await expect(productListPage.card("ハンモック")).toHaveCount(0);
  });
});
