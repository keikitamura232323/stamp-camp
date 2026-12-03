import { expect, test } from "./fixtures.ts";
import type { StoredCartLine } from "./pages/cart-storage.ts";
import type { PaymentMethodName } from "./pages/payment-page.ts";
import type { ReviewPage } from "./pages/review-page.ts";
import type { Shop } from "./pages/shop.ts";
import type { ShippingForm } from "./pages/shipping-page.ts";

// 購入フォーム（docs/prep/01）の動作確認。学習者向けの問題ではなく、こちらの確認用。
// 商品（docs/prep/05）：4 ヘッドライト 1,985円、5 たいまつ 980円、7 寝袋 5,000円、8 テント 12,800円（在庫3）

const HANAKO: ShippingForm = {
  name: "冒険 花子",
  postalCode: "123-4567",
  prefecture: "東京都",
  address: "はじまりの村1-2-3",
  phone: "090-1234-5678",
};

type CheckoutShop = Pick<Shop, "cartStorage" | "cartPage">;

// カートを用意して、お届け先と支払い方法を入れ、確認画面まで進む
async function reachReview(
  { cartStorage, cartPage }: CheckoutShop,
  lines: StoredCartLine[],
  payment: PaymentMethodName,
  form: ShippingForm = HANAKO,
): Promise<ReviewPage> {
  await cartStorage.seed(lines);
  await cartPage.goto();
  const shipping = await cartPage.proceedToCheckout();
  await shipping.fill(form);
  const paymentPage = await shipping.continueToPayment();
  await paymentPage.choose(payment);
  return paymentPage.continueToReview();
}

test.describe("購入の流れ", () => {
  test("カートからお届け先・支払い方法・確認を経て注文でき、カートが空になる", async ({
    page,
    cartStorage,
    cartPage,
    header,
  }) => {
    await cartStorage.seed([{ productId: 4, quantity: 2 }]);
    await cartPage.goto();
    const shipping = await cartPage.proceedToCheckout();
    await expect(shipping.heading).toBeVisible();
    await expect(shipping.steps.current).toHaveText("1. お届け先");

    await shipping.fill(HANAKO);
    const payment = await shipping.continueToPayment();
    await expect(payment.steps.current).toHaveText("2. 支払い方法");
    await payment.choose("銀行振込");

    const review = await payment.continueToReview();
    await expect(review.steps.current).toHaveText("3. 確認");
    await expect(review.shippingDetails).toContainText("冒険 花子");
    await expect(review.shippingDetails).toContainText("東京都はじまりの村1-2-3");
    await expect(review.paymentMethod).toHaveText("銀行振込");
    await expect(review.lines).toHaveText(["ヘッドライト × 2（3,970円）"]);
    await expect(review.shipping).toHaveText("500円");
    await expect(review.paymentFee).toHaveCount(0);
    await expect(review.total).toHaveText("4,470円");

    const complete = await review.placeOrder();
    // 処理中は押せない（約1秒）
    await expect(review.placeOrderButton).toBeDisabled();
    await expect(review.processing).toBeVisible();

    await expect(complete.heading).toBeVisible();
    await expect(complete.orderNumber).toHaveText("SC-0003");
    await expect(page).toHaveURL(/\/orders\/SC-0003\/complete$/);
    await expect(header.cartBadge).toHaveCount(0);
    expect(await cartStorage.read()).toEqual([]);
  });

  test("代金引換なら、手数料330円が合計に入る", async ({ cartStorage, cartPage }) => {
    const review = await reachReview(
      { cartStorage, cartPage },
      [{ productId: 4, quantity: 1 }],
      "代金引換",
    );
    await expect(review.paymentFee).toHaveText("330円");
    await expect(review.total).toHaveText("2,815円");
  });

  test("クーポンの割引が、確認画面と注文に引き継がれる", async ({ cartStorage, cartPage }) => {
    await cartStorage.seed([{ productId: 7, quantity: 1 }]);
    await cartPage.goto();
    await cartPage.applyCoupon("WELCOME10");
    await expect(cartPage.discount).toHaveText("-500円");
    const shipping = await cartPage.proceedToCheckout();
    await shipping.fill(HANAKO);
    const payment = await shipping.continueToPayment();
    await payment.choose("コンビニ払い");
    const review = await payment.continueToReview();
    await expect(review.discount).toHaveText("-500円");
    await expect(review.total).toHaveText("5,000円"); // 4,500円 + 送料500円
    const complete = await review.placeOrder();
    await expect(complete.orderNumber).toHaveText("SC-0003");
  });

  test("確認画面で再読み込みしても、入力した内容が残る", async ({
    page,
    cartStorage,
    cartPage,
  }) => {
    const review = await reachReview(
      { cartStorage, cartPage },
      [{ productId: 5, quantity: 1 }],
      "コンビニ払い",
    );
    await expect(review.paymentMethod).toHaveText("コンビニ払い");
    await page.reload();
    await expect(review.shippingDetails).toContainText("冒険 花子");
    await expect(review.paymentMethod).toHaveText("コンビニ払い");
  });
});

test.describe("入力チェック", () => {
  test.beforeEach(async ({ cartStorage, shippingPage }) => {
    await cartStorage.seed([{ productId: 5, quantity: 1 }]);
    await shippingPage.goto();
  });

  test("空のまま「次へ」を押すと、各欄の下にエラーを出し、最初の欄に移る", async ({
    page,
    shippingPage,
  }) => {
    await shippingPage.submitExpectingErrors();
    await expect(shippingPage.nameError).toHaveText("氏名を入力してください");
    await expect(shippingPage.postalCodeError).toHaveText("郵便番号を入力してください");
    await expect(shippingPage.prefectureError).toHaveText("都道府県を選んでください");
    await expect(shippingPage.addressError).toHaveText("住所を入力してください");
    await expect(shippingPage.phoneError).toHaveText("電話番号を入力してください");
    await expect(shippingPage.name).toBeFocused();
    await expect(shippingPage.name).toHaveAccessibleDescription("氏名を入力してください");
    await expect(page).toHaveURL(/\/checkout\/shipping$/);
  });

  test("郵便番号は7桁だけ（6桁は通らない、ハイフンなしは通る）", async ({ shippingPage }) => {
    await shippingPage.fill({ ...HANAKO, postalCode: "123-456" });
    await shippingPage.submitExpectingErrors();
    await expect(shippingPage.postalCodeError).toHaveText(
      "郵便番号は7桁の数字で入力してください（例：123-4567）",
    );
    await expect(shippingPage.postalCode).toBeFocused();

    await shippingPage.fill({ postalCode: "1234567" });
    const payment = await shippingPage.continueToPayment();
    await expect(payment.heading).toBeVisible();
  });

  test("電話番号は数字10〜11桁（ハイフン可）", async ({ shippingPage }) => {
    await shippingPage.fill({ ...HANAKO, phone: "090-1234-56" }); // 9桁
    await shippingPage.submitExpectingErrors();
    await expect(shippingPage.phoneError).toHaveText(
      "電話番号は10〜11桁の数字で入力してください（ハイフン可）",
    );
    await shippingPage.fill({ phone: "0312345678" });
    const payment = await shippingPage.continueToPayment();
    await expect(payment.heading).toBeVisible();
  });

  test("氏名は40文字まで", async ({ shippingPage }) => {
    await shippingPage.fill({ ...HANAKO, name: "あ".repeat(41) });
    await shippingPage.submitExpectingErrors();
    await expect(shippingPage.nameError).toHaveText("氏名は40文字以内で入力してください");
  });

  test("支払い方法を選ばずに「次へ」を押すと、エラーを出す", async ({ shippingPage }) => {
    await shippingPage.fill(HANAKO);
    const payment = await shippingPage.continueToPayment();
    await payment.submitExpectingError();
    await expect(payment.error).toHaveText("支払い方法を選んでください");
  });
});

test.describe("ステップの行き来", () => {
  test("「戻る」で前のステップに戻っても、入力した内容が残る", async ({
    cartStorage,
    shippingPage,
  }) => {
    await cartStorage.seed([{ productId: 5, quantity: 1 }]);
    await shippingPage.goto();
    await shippingPage.fill(HANAKO);
    const payment = await shippingPage.continueToPayment();
    await payment.choose("代金引換");
    const shipping = await payment.back();
    await expect(shipping.name).toHaveValue("冒険 花子");
    await expect(shipping.postalCode).toHaveValue("123-4567");
    await expect(shipping.prefecture).toHaveValue("東京都");
    await expect(shipping.address).toHaveValue("はじまりの村1-2-3");
    await expect(shipping.phone).toHaveValue("090-1234-5678");
    const paymentAgain = await shipping.continueToPayment();
    await expect(paymentAgain.method("代金引換")).toBeChecked();
  });

  test("確認画面の「変更する」で戻り、変えた内容が確認画面に出る", async ({
    cartStorage,
    cartPage,
  }) => {
    const review = await reachReview(
      { cartStorage, cartPage },
      [{ productId: 5, quantity: 1 }],
      "銀行振込",
    );
    const shipping = await review.changeShipping();
    await shipping.fill({ name: "冒険 次郎" });
    const payment = await shipping.continueToPayment();
    await payment.choose("代金引換");
    const reviewAgain = await payment.continueToReview();
    await expect(reviewAgain.shippingDetails).toContainText("冒険 次郎");
    await expect(reviewAgain.paymentMethod).toHaveText("代金引換（手数料330円）");
    await expect(reviewAgain.paymentFee).toHaveText("330円");
  });

  test("カートが空のまま購入画面を開くと、カートに戻る", async ({
    page,
    shippingPage,
    reviewPage,
    cartPage,
  }) => {
    await shippingPage.goto();
    await expect(page).toHaveURL(/\/cart$/);
    await expect(cartPage.emptyMessage).toBeVisible();
    await reviewPage.goto();
    await expect(page).toHaveURL(/\/cart$/);
  });

  test("お届け先を入れずに支払い方法を開くと、お届け先に戻る", async ({
    page,
    cartStorage,
    paymentPage,
    shippingPage,
  }) => {
    await cartStorage.seed([{ productId: 5, quantity: 1 }]);
    await paymentPage.goto();
    await expect(page).toHaveURL(/\/checkout\/shipping$/);
    await expect(shippingPage.heading).toBeVisible();
  });
});

test.describe("注文の確定に失敗したとき", () => {
  test("確認画面のまま文言を出し、もう一度押せる。入力とカートは残る", async ({
    cartStorage,
    cartPage,
    networkFaults,
    header,
  }) => {
    const review = await reachReview(
      { cartStorage, cartPage },
      [{ productId: 4, quantity: 2 }],
      "銀行振込",
    );
    const restore = await networkFaults.failOrder();
    await review.placeOrderExpectingFailure();
    await expect(review.orderError).toHaveText("通信に失敗しました。もう一度お試しください");
    await expect(review.placeOrderButton).toBeEnabled();
    await expect(review.shippingDetails).toContainText("冒険 花子");
    await expect(header.cartBadge).toHaveText("2");

    await restore();
    const complete = await review.placeOrder();
    await expect(complete.orderNumber).toHaveText("SC-0003");
  });

  test("在庫が足りなくなっていたら、理由を出す", async ({ cartStorage, cartPage }) => {
    // テント（在庫3）を3点注文してから、もう一度同じカートで注文する
    const first = await reachReview(
      { cartStorage, cartPage },
      [{ productId: 8, quantity: 3 }],
      "銀行振込",
    );
    const complete = await first.placeOrder();
    await expect(complete.orderNumber).toHaveText("SC-0003");

    const second = await reachReview(
      { cartStorage, cartPage },
      [{ productId: 8, quantity: 3 }],
      "銀行振込",
    );
    await second.placeOrderExpectingFailure();
    await expect(second.orderError).toHaveText(
      "在庫が足りない商品があります。カートを確かめてください",
    );
  });
});

test.describe("壊した版（購入フォーム）", () => {
  test("checkout-01：郵便番号が6桁でも通り、注文できる", async ({
    shippingPage,
    cartStorage,
    openVariantShop,
  }) => {
    await cartStorage.seed([{ productId: 5, quantity: 1 }]);
    await shippingPage.goto();
    await shippingPage.fill({ ...HANAKO, postalCode: "123-456" });
    await shippingPage.submitExpectingErrors();
    await expect(shippingPage.postalCodeError).toBeVisible();

    const broken = await openVariantShop("checkout-01");
    const review = await reachReview(broken, [{ productId: 5, quantity: 1 }], "銀行振込", {
      ...HANAKO,
      postalCode: "123-456",
    });
    await expect(review.shippingDetails).toContainText("123-456");
    const complete = await review.placeOrder();
    await expect(complete.orderNumber).toHaveText("SC-0003");
  });

  test("checkout-03：代金引換の手数料が合計に入らない", async ({ openVariantShop }) => {
    const review = await reachReview(
      await openVariantShop("checkout-03"),
      [{ productId: 4, quantity: 1 }],
      "代金引換",
    );
    await expect(review.paymentFee).toHaveText("330円");
    await expect(review.total).toHaveText("2,485円");
  });

  test("checkout-05：注文後もカートが空にならない", async ({ openVariantShop }) => {
    const broken = await openVariantShop("checkout-05");
    const review = await reachReview(broken, [{ productId: 4, quantity: 2 }], "銀行振込");
    const complete = await review.placeOrder();
    await expect(complete.orderNumber).toHaveText("SC-0003");
    await expect(broken.header.cartBadge).toHaveText("2");
    expect(await broken.cartStorage.read()).toEqual([{ productId: 4, quantity: 2 }]);
  });
});
