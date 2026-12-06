import { expect, test } from "./fixtures.ts";
import type { CartPage } from "./pages/cart-page.ts";
import type { CartStorage } from "./pages/cart-storage.ts";
import type { ShippingForm } from "./pages/shipping-page.ts";

// checkout.feature の受け入れ条件から、AIが書いたテストの例です。
// どのテストも毎回通りますが、受け入れ条件をすべて網羅しているでしょうか。

const HEADLAMP = 4; // ヘッドライト 1,985円

const HANAKO: ShippingForm = {
  name: "冒険 花子",
  postalCode: "123-4567",
  prefecture: "東京都",
  address: "はじまりの村1-2-3",
  phone: "090-1234-5678",
};

// 背景：カートにヘッドライトを1点入れて、お届け先の画面まで進む
async function startCheckout(cartStorage: CartStorage, cartPage: CartPage) {
  await cartStorage.seed([{ productId: HEADLAMP, quantity: 1 }]);
  await cartPage.goto();
  return cartPage.proceedToCheckout();
}

test.describe("購入フォーム", () => {
  test("郵便番号が7桁なら、支払い方法へ進める", async ({ cartStorage, cartPage }) => {
    const shipping = await startCheckout(cartStorage, cartPage);
    await shipping.fill(HANAKO);
    const payment = await shipping.continueToPayment();
    await expect(payment.heading).toBeVisible();
  });

  test("銀行振込なら、手数料はかからない", async ({ cartStorage, cartPage }) => {
    const shipping = await startCheckout(cartStorage, cartPage);
    await shipping.fill(HANAKO);
    const payment = await shipping.continueToPayment();
    await payment.choose("銀行振込");
    const review = await payment.continueToReview();
    await expect(review.paymentFee).toHaveCount(0);
    await expect(review.total).toHaveText("2,485円");
  });

  test("代金引換なら、手数料330円が合計に入る", async ({ cartStorage, cartPage }) => {
    const shipping = await startCheckout(cartStorage, cartPage);
    await shipping.fill(HANAKO);
    const payment = await shipping.continueToPayment();
    await payment.choose("代金引換");
    const review = await payment.continueToReview();
    await expect(review.paymentFee).toHaveText("330円");
  });

  test("注文を確定すると、カートが空になる", async ({ cartStorage, cartPage }) => {
    const shipping = await startCheckout(cartStorage, cartPage);
    await shipping.fill(HANAKO);
    const payment = await shipping.continueToPayment();
    await payment.choose("銀行振込");
    const review = await payment.continueToReview();
    const complete = await review.placeOrder();
    await expect(complete.heading).toBeVisible();
    await expect(complete.orderNumber).toBeVisible();
  });
});
