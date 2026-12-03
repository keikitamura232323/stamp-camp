import { expect, test } from "./fixtures.ts";
import { Shop } from "./pages/shop.ts";

// 画面側の壊した版が、docs/prep/02 のとおりに壊れているか。
// 正常版でも同じ手順を流し、正常版では壊れていないことも確かめる。

async function addLanternTwice({ productDetailPage }: Shop) {
  await productDetailPage.goto(1);
  await productDetailPage.addToCart();
  await expect(productDetailPage.addedNotice).toBeVisible();
  await productDetailPage.addToCart(2);
}

test("cart-01：同じ商品を2回追加すると、行が2つになる", async ({ page, openVariantShop }) => {
  const normal = new Shop(page);
  await addLanternTwice(normal);
  await expect(normal.header.cartBadge).toHaveText("3");
  expect(await normal.cartStorage.read()).toEqual([{ productId: 1, quantity: 3 }]);

  const broken = await openVariantShop("cart-01");
  await addLanternTwice(broken);
  await expect(broken.header.cartBadge).toHaveText("3");
  expect(await broken.cartStorage.read()).toEqual([
    { productId: 1, quantity: 1 },
    { productId: 1, quantity: 2 },
  ]);
  const cart = await broken.header.openCart();
  await expect(cart.lines).toHaveCount(2);
});

test("cart-02：バッジが合計数量ではなく種類数になる", async ({
  productDetailPage,
  header,
  openVariantShop,
}) => {
  await productDetailPage.goto(7);
  await productDetailPage.addToCart(2);
  await expect(header.cartBadge).toHaveText("2");

  const broken = await openVariantShop("cart-02");
  await broken.productDetailPage.goto(7);
  await broken.productDetailPage.addToCart(2);
  await expect(broken.header.cartBadge).toHaveText("1");
});

test("error-01：商品一覧の取得に失敗しても、エラーを出さず読み込み中のまま", async ({
  productListPage,
  networkFaults,
  openVariantShop,
}) => {
  await networkFaults.failProductList();
  await productListPage.goto();
  await expect(productListPage.loadError.message).toBeVisible();

  const broken = await openVariantShop("error-01");
  await broken.networkFaults.failProductList();
  await broken.productListPage.goto();
  await expect(broken.productListPage.loading).toBeVisible();
  await expect(broken.productListPage.loadError.message).toHaveCount(0);
  await expect(broken.productListPage.loadError.retryButton).toHaveCount(0);
});

test("画面側の壊した版でも、壊していない機能は正常版と同じに動く", async ({ openVariantShop }) => {
  for (const variant of ["cart-01", "cart-02", "error-01", "checkout-01", "checkout-05"] as const) {
    const { productListPage } = await openVariantShop(variant);
    await productListPage.goto("?q=led");
    await expect(productListPage.cards).toHaveCount(1);
    await expect(productListPage.cards).toContainText("LEDランタン");
  }
});
