// q09 の模範解答。work/ に置くときは、読み込み先を ./fixtures.ts と ./pages/... に変えてください。
import { expect, test } from "../work/fixtures.ts";
import type { ShippingForm } from "../work/pages/shipping-page.ts";

const SLEEPING_BAG = 7; // 寝袋 5,000円

const HANAKO: ShippingForm = {
  name: "冒険 花子",
  postalCode: "123-4567",
  prefecture: "東京都",
  address: "はじまりの村1-2-3",
  phone: "090-1234-5678",
};

test.describe("カートから注文まで", () => {
  test("同じ品を2回カートに入れると、1行にまとまって数量が足される", async ({
    productDetailPage,
    header,
  }) => {
    await productDetailPage.goto(SLEEPING_BAG);
    await productDetailPage.addToCart(1);
    await expect(header.cartBadge).toHaveText("1");
    await productDetailPage.addToCart(1);
    await expect(header.cartBadge).toHaveText("2");

    const cart = await header.openCart();
    await expect(cart.lines).toHaveCount(1);
    await expect(cart.line("寝袋").quantity).toHaveValue("2");
    await expect(cart.subtotal).toHaveText("10,000円");
  });

  test("ちょうど5,000円の注文は送料無料で、注文するとカートが空になる", async ({
    productDetailPage,
    header,
  }) => {
    await productDetailPage.goto(SLEEPING_BAG);
    await productDetailPage.addToCart(1);
    await expect(header.cartBadge).toHaveText("1");

    const cart = await header.openCart();
    await expect(cart.subtotal).toHaveText("5,000円");
    await expect(cart.shipping).toHaveText("0円");
    await expect(cart.total).toHaveText("5,000円");

    const shipping = await cart.proceedToCheckout();
    await shipping.fill(HANAKO);
    const payment = await shipping.continueToPayment();
    await payment.choose("銀行振込");
    const review = await payment.continueToReview();
    await expect(review.lines).toHaveText(["寝袋 × 1（5,000円）"]);
    await expect(review.shipping).toHaveText("0円");
    await expect(review.total).toHaveText("5,000円");

    const complete = await review.placeOrder();
    await expect(complete.orderNumber).toHaveText(/^SC-\d{4}$/);
    await expect(header.cartBadge).toHaveCount(0);
    const emptyCart = await header.openCart();
    await expect(emptyCart.emptyMessage).toBeVisible();
  });
});
