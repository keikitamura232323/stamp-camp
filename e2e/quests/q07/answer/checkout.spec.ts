// q07 の模範解答。work/ に置くときは、読み込み先を ./fixtures.ts と ./pages/... に変えてください。
import { expect, test } from "../work/fixtures.ts";
import type { CartPage } from "../work/pages/cart-page.ts";
import type { CartStorage } from "../work/pages/cart-storage.ts";
import type { ShippingForm } from "../work/pages/shipping-page.ts";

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

  test("郵便番号が6桁なら、先へ進めない", async ({ cartStorage, cartPage }) => {
    const shipping = await startCheckout(cartStorage, cartPage);
    await shipping.fill({ ...HANAKO, postalCode: "123-456" });
    await shipping.submitExpectingErrors();
    await expect(shipping.postalCodeError).toHaveText(
      "郵便番号は7桁の数字で入力してください（例：123-4567）",
    );
    // 「お届け先の画面のまま」：見出しが残り、ステップも1のまま
    await expect(shipping.heading).toBeVisible();
    await expect(shipping.steps.current).toHaveText("1. お届け先");
  });

  test("銀行振込なら、手数料はかからない", async ({ cartStorage, cartPage }) => {
    const shipping = await startCheckout(cartStorage, cartPage);
    await shipping.fill(HANAKO);
    const payment = await shipping.continueToPayment();
    await payment.choose("銀行振込");
    const review = await payment.continueToReview();
    await expect(review.total).toHaveText("2,485円");
    await expect(review.paymentFee).toHaveCount(0);
  });

  test("代金引換なら、手数料330円が合計に入る", async ({ cartStorage, cartPage }) => {
    const shipping = await startCheckout(cartStorage, cartPage);
    await shipping.fill(HANAKO);
    const payment = await shipping.continueToPayment();
    await payment.choose("代金引換");
    const review = await payment.continueToReview();
    await expect(review.paymentFee).toHaveText("330円");
    await expect(review.total).toHaveText("2,815円");
  });

  test("注文を確定すると、カートが空になる", async ({ cartStorage, cartPage, header }) => {
    const shipping = await startCheckout(cartStorage, cartPage);
    await shipping.fill(HANAKO);
    const payment = await shipping.continueToPayment();
    await payment.choose("銀行振込");
    const review = await payment.continueToReview();
    // 注文の前は、バッジに数量が出ている（あとで「消えた」ことに意味を持たせる）
    await expect(header.cartBadge).toHaveText("1");

    const complete = await review.placeOrder();
    await expect(complete.heading).toBeVisible();
    await expect(complete.orderNumber).toHaveText(/^SC-\d{4}$/);
    await expect(header.cartBadge).toHaveCount(0);

    const cart = await header.openCart();
    await expect(cart.emptyMessage).toBeVisible();
  });
});
