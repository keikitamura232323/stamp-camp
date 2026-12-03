import { expect, test } from "./fixtures.ts";

// 注文履歴とキャンセル（docs/prep/01）の動作確認。学習者向けの問題ではなく、こちらの確認用。
// サンプル注文：SC-0001（2026-11-01、発送済み、3,980円）、SC-0002（2026-11-15、発送済み、13,130円）

test.describe("注文履歴", () => {
  test("初めて開くと、発送済みのサンプル注文2件が新しい順に出る", async ({ orderHistoryPage }) => {
    await orderHistoryPage.goto();
    await expect(orderHistoryPage.orderNumbers).toHaveText(["SC-0002", "SC-0001"]);
    await expect(orderHistoryPage.row("SC-0002").status).toHaveText("発送済み");
    await expect(orderHistoryPage.row("SC-0001").total).toHaveText("3,980円");
  });

  test("新しい注文が先頭に「受付済み」で出る", async ({ header, shopApi, orderHistoryPage }) => {
    await orderHistoryPage.goto();
    const id = await shopApi.createOrder([{ productId: 4, quantity: 1 }]);
    await orderHistoryPage.goto();
    await expect(orderHistoryPage.orderNumbers).toHaveText([id, "SC-0002", "SC-0001"]);
    await expect(orderHistoryPage.row(id).status).toHaveText("受付済み");
    await expect(orderHistoryPage.row(id).total).toHaveText("2,485円");
    await expect(header.ordersLink).toBeVisible();
  });

  test("一覧から詳細を開ける", async ({ page, orderHistoryPage }) => {
    await orderHistoryPage.goto();
    const detail = await orderHistoryPage.openOrder("SC-0002");
    await expect(page).toHaveURL(/\/orders\/SC-0002$/);
    await expect(detail.orderNumber).toHaveText("SC-0002");
    await expect(detail.lines).toHaveText(["テント（2人用） × 1（12,800円）"]);
    await expect(detail.paymentFee).toHaveText("330円");
    await expect(detail.total).toHaveText("13,130円");
    await expect(detail.paymentMethod).toHaveText("代金引換（手数料330円）");
  });

  test("ヘッダーから注文履歴を開ける", async ({ productListPage, header }) => {
    await productListPage.goto();
    const history = await header.openOrderHistory();
    await expect(history.heading).toBeVisible();
  });

  test("ない注文は「注文が見つかりません」", async ({ orderDetailPage }) => {
    await orderDetailPage.goto("SC-9999");
    await expect(orderDetailPage.notFoundHeading).toBeVisible();
  });
});

test.describe("キャンセル", () => {
  test("発送済みの注文には「キャンセルする」が出ない", async ({ orderDetailPage }) => {
    await orderDetailPage.goto("SC-0001");
    await expect(orderDetailPage.status).toHaveText("発送済み");
    await expect(orderDetailPage.cancelButton).toHaveCount(0);
  });

  test("確認ダイアログで「はい」を選ぶと、その場でキャンセル済みになり、在庫が戻る", async ({
    shopApi,
    orderDetailPage,
    productDetailPage,
    orderHistoryPage,
  }) => {
    await orderHistoryPage.goto();
    const id = await shopApi.createOrder([{ productId: 8, quantity: 3 }]); // テント（在庫3）
    await productDetailPage.goto(8);
    await expect(productDetailPage.stockStatus).toHaveText("在庫切れ");

    await orderDetailPage.goto(id);
    await expect(orderDetailPage.status).toHaveText("受付済み");
    const dialog = await orderDetailPage.openCancelDialog();
    await expect(dialog.root).toBeVisible();
    await dialog.confirm();
    await expect(dialog.root).toBeHidden();
    await expect(orderDetailPage.status).toHaveText("キャンセル済み");
    await expect(orderDetailPage.cancelledNotice).toBeVisible();
    await expect(orderDetailPage.cancelButton).toHaveCount(0);

    await productDetailPage.goto(8);
    await expect(productDetailPage.stockStatus).toHaveText("在庫あり（残り3点）");
    await orderHistoryPage.goto();
    await expect(orderHistoryPage.row(id).status).toHaveText("キャンセル済み");
  });

  test("確認ダイアログで「いいえ」を選ぶと、何も変わらない", async ({
    page,
    shopApi,
    orderDetailPage,
    orderHistoryPage,
  }) => {
    await orderHistoryPage.goto();
    const id = await shopApi.createOrder([{ productId: 4, quantity: 1 }]);
    await orderDetailPage.goto(id);
    const dialog = await orderDetailPage.openCancelDialog();
    await dialog.dismiss();
    await expect(dialog.root).toBeHidden();
    await expect(orderDetailPage.status).toHaveText("受付済み");
    await expect(orderDetailPage.cancelButton).toBeVisible();
    await page.reload();
    await expect(orderDetailPage.status).toHaveText("受付済み");
  });

  test("APIで発送済みにした注文は、キャンセルできない", async ({
    shopApi,
    orderDetailPage,
    orderHistoryPage,
  }) => {
    await orderHistoryPage.goto();
    const id = await shopApi.createOrder([{ productId: 4, quantity: 1 }]);
    await shopApi.shipOrder(id);
    await orderDetailPage.goto(id);
    await expect(orderDetailPage.status).toHaveText("発送済み");
    await expect(orderDetailPage.cancelButton).toHaveCount(0);
  });

  test("キャンセルの通信に失敗したら文言を出し、ステータスは変えない", async ({
    shopApi,
    networkFaults,
    orderDetailPage,
    orderHistoryPage,
  }) => {
    await orderHistoryPage.goto();
    const id = await shopApi.createOrder([{ productId: 4, quantity: 1 }]);
    await networkFaults.failCancel();
    await orderDetailPage.goto(id);
    const dialog = await orderDetailPage.openCancelDialog();
    await dialog.confirm();
    await expect(orderDetailPage.cancelError).toHaveText(
      "通信に失敗しました。もう一度お試しください",
    );
    await expect(orderDetailPage.status).toHaveText("受付済み");
  });

  test("画面で注文してから、注文履歴でキャンセルできる", async ({ cartStorage, cartPage }) => {
    await cartStorage.seed([{ productId: 5, quantity: 1 }]);
    await cartPage.goto();
    const shipping = await cartPage.proceedToCheckout();
    await shipping.fill({
      name: "冒険 花子",
      postalCode: "1234567",
      prefecture: "北海道",
      address: "はじまりの村1-2-3",
      phone: "0312345678",
    });
    const payment = await shipping.continueToPayment();
    await payment.choose("コンビニ払い");
    const review = await payment.continueToReview();
    const complete = await review.placeOrder();
    await expect(complete.orderNumber).toHaveText("SC-0003");

    const history = await complete.openOrderHistory();
    const detail = await history.openOrder("SC-0003");
    const dialog = await detail.openCancelDialog();
    await dialog.confirm();
    await expect(detail.status).toHaveText("キャンセル済み");
  });
});

test.describe("壊した版（注文履歴）", () => {
  test("orders-02：発送済みの注文にも「キャンセルする」が出る", async ({ openVariantShop }) => {
    const { orderDetailPage } = await openVariantShop("orders-02");
    await orderDetailPage.goto("SC-0001");
    await expect(orderDetailPage.status).toHaveText("発送済み");
    await expect(orderDetailPage.cancelButton).toBeVisible();
  });

  test("orders-03：確認ダイアログで「いいえ」を選んでもキャンセルされる", async ({
    openVariantShop,
  }) => {
    const { shopApi, orderDetailPage, orderHistoryPage } = await openVariantShop("orders-03");
    await orderHistoryPage.goto();
    const id = await shopApi.createOrder([{ productId: 4, quantity: 1 }]);
    await orderDetailPage.goto(id);
    const dialog = await orderDetailPage.openCancelDialog();
    await dialog.dismiss();
    await expect(orderDetailPage.status).toHaveText("キャンセル済み");
  });
});
