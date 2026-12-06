import { expect, test } from "./fixtures.ts";

// 商品一覧の「検索」と「価格の高い順」のテスト。
// AIに「商品一覧の検索と並び替えのテストを書いて」と頼んで出てきた、という設定の例です。
// 手元では通るのに、採点では、たまに落ちます。わざと弱点を入れてあります。このファイルを直してください。

test.describe("商品一覧の検索と並び替え", () => {
  test("商品名で探せる", async ({ page, productListPage }) => {
    await productListPage.goto();
    await productListPage.search("ランタン");

    // 検索は入力が止まって300ms後に始まるので、余裕をみて1秒待つ
    await page.waitForTimeout(1000);
    expect(await productListPage.cards.count()).toBe(2);
  });

  test("価格の高い順に並ぶ", async ({ page, productListPage }) => {
    await productListPage.goto();
    await productListPage.category("灯り").check();
    await productListPage.sort.selectOption("price_desc");

    // 並び替えは待たずに始まるので、少しだけ待つ
    await page.waitForTimeout(700);
    const texts = await productListPage.prices.allTextContents();
    const prices = texts.map((t) => Number(t.replace(/[^0-9]/g, "")));
    expect(prices).toHaveLength(6);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });
});
