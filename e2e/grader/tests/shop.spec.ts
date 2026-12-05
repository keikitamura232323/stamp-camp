import { expect, test } from "./fixtures.ts";

// 練習用ショップの画面が、仕様（docs/prep/01）どおりに動くかの確認。
// 学習者向けの問題ではなく、こちらの動作確認用。

test.describe("商品一覧", () => {
  test("既定はおすすめ順で30点を出す", async ({ productListPage }) => {
    await productListPage.goto();
    await expect(productListPage.resultCount).toHaveText("30件");
    await expect(productListPage.cards.first()).toContainText("LEDランタン");
  });

  test("検索語で絞り込み、URLにも残る", async ({ page, productListPage }) => {
    await productListPage.goto();
    await productListPage.search("  led ");
    await expect(productListPage.cards).toHaveCount(1);
    await expect(productListPage.cards).toContainText("LEDランタン");
    await expect(page).toHaveURL(/q=/);
  });

  test("条件はURLから復元される", async ({ productListPage }) => {
    await productListPage.goto("?category=light&category=food&inStock=true&sort=price_desc");
    await expect(productListPage.category("灯り")).toBeChecked();
    await expect(productListPage.category("食料")).toBeChecked();
    await expect(productListPage.inStockOnly).toBeChecked();
    await expect(productListPage.sort).toHaveValue("price_desc");
    await expect(productListPage.resultCount).toHaveText("10件");
    await expect(productListPage.prices.first()).toHaveText("3,480円");
  });

  test("チェックボックスで、カテゴリと在庫ありのみを選べる", async ({ productListPage }) => {
    await productListPage.goto();
    await productListPage.category("灯り").check();
    await expect(productListPage.category("灯り")).toBeChecked();
    await expect(productListPage.resultCount).toHaveText("6件");
    await productListPage.inStockOnly.check();
    await expect(productListPage.inStockOnly).toBeChecked();
    await expect(productListPage.resultCount).toHaveText("5件");
    await productListPage.inStockOnly.uncheck();
    await expect(productListPage.resultCount).toHaveText("6件");
  });

  test("価格帯は両端を含む", async ({ productListPage }) => {
    await productListPage.goto("?sort=price_asc");
    await productListPage.setPriceRange(1000, 5000);
    await expect(productListPage.prices.first()).toHaveText("1,000円");
    await expect(productListPage.prices.last()).toHaveText("5,000円");
  });

  test("下限が上限より大きいと、検索せずに理由を出す", async ({ productListPage }) => {
    await productListPage.goto("?minPrice=5000&maxPrice=1000");
    await expect(productListPage.priceRangeError).toHaveText("価格の下限は上限以下にしてください");
    await expect(productListPage.cards).toHaveCount(0);
  });

  test("0件のときは案内を出す", async ({ productListPage }) => {
    await productListPage.goto("?q=%E3%83%89%E3%83%A9%E3%82%B4%E3%83%B3");
    await expect(productListPage.emptyMessage).toBeVisible();
  });

  test("通信に失敗したら、文言と再読み込みのボタンを出す", async ({
    productListPage,
    networkFaults,
  }) => {
    const restore = await networkFaults.failProductList();
    await productListPage.goto();
    await expect(productListPage.loadError.message).toBeVisible();
    await restore();
    await productListPage.loadError.retry();
    await expect(productListPage.resultCount).toHaveText("30件");
  });
});

test.describe("商品詳細とカートへの追加", () => {
  test("一覧から詳細を開き、カートに追加するとバッジが合計数量になる", async ({
    page,
    productListPage,
    header,
  }) => {
    await productListPage.goto();
    const detail = await productListPage.openProduct("寝袋");
    await expect(page).toHaveURL(/\/items\/7$/);
    await expect(detail.heading).toHaveText("寝袋");
    await expect(detail.stockStatus).toHaveText("在庫あり（残り6点）");

    await detail.addToCart(2);
    await expect(detail.addedNotice).toBeVisible();
    await expect(header.cartBadge).toHaveText("2");

    await detail.addToCart();
    await expect(header.cartBadge).toHaveText("4");

    await page.reload();
    await expect(header.cartBadge).toHaveText("4");
  });

  test("数量は在庫数と10の小さい方まで選べる", async ({ productDetailPage }) => {
    await productDetailPage.goto(8); // テント（在庫3）
    await expect(productDetailPage.quantityOptions).toHaveCount(3);
    await productDetailPage.goto(13); // 携帯食（在庫20）
    await expect(productDetailPage.quantityOptions).toHaveCount(10);
  });

  test("在庫切れの商品はカートに追加できない", async ({ productDetailPage }) => {
    await productDetailPage.goto(11);
    await expect(productDetailPage.stockStatus).toHaveText("在庫切れ");
    await expect(productDetailPage.addButton).toBeDisabled();
  });

  test("ない商品は「商品が見つかりません」", async ({ productDetailPage }) => {
    await productDetailPage.goto(999);
    await expect(productDetailPage.notFoundHeading).toBeVisible();
  });
});
