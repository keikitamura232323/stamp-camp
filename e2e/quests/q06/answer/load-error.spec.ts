// q06 の模範解答。work/ に置くときは、読み込み先を ./fixtures.ts に変えてください。
import { expect, test } from "../work/fixtures.ts";

test.describe("商品一覧の通信の失敗", () => {
  test("通信に失敗すると、文言と「もう一度読み込む」ボタンが出る", async ({
    productListPage,
    networkFaults,
  }) => {
    await networkFaults.failProductList();
    await productListPage.goto();

    // 失敗の表示が出るのを待ってから、ほかの表示がないことを確かめる
    await expect(productListPage.loadError.message).toBeVisible();
    await expect(productListPage.loadError.retryButton).toBeVisible();
    await expect(productListPage.loading).toBeHidden();
    await expect(productListPage.cards).toHaveCount(0);
  });

  test("通信が戻ってから「もう一度読み込む」を押すと、商品が表示される", async ({
    productListPage,
    networkFaults,
  }) => {
    const restore = await networkFaults.failProductList();
    await productListPage.goto();
    await expect(productListPage.loadError.message).toBeVisible();

    await restore();
    await productListPage.loadError.retry();
    await expect(productListPage.resultCount).toHaveText("30件");
    await expect(productListPage.cards).toHaveCount(30);
    await expect(productListPage.loadError.message).toBeHidden();
  });
});
