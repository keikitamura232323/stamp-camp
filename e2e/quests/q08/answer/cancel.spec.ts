// q08 の指示から書けるテストの例。
import { expect, test } from "./fixtures.ts";

const HEADLAMP = 4; // ヘッドライト 1,985円

test.describe("注文のキャンセル", () => {
  test.beforeEach(async ({ orderHistoryPage }) => {
    // 先に画面を開いて、ブラウザに閲覧ごとの識別子（クッキー）を持たせる。
    // shopApi は page.request を使うので、同じ識別子で注文を作れる
    await orderHistoryPage.goto();
    await expect(orderHistoryPage.heading).toBeVisible();
  });

  test("発送済みの注文には「キャンセルする」が出ない", async ({ shopApi, orderDetailPage }) => {
    const id = await shopApi.createOrder([{ productId: HEADLAMP, quantity: 1 }]);
    await shopApi.shipOrder(id);

    await orderDetailPage.goto(id);
    // 状態が出たことを確かめてから、ボタンがないことを確かめる
    await expect(orderDetailPage.status).toHaveText("発送済み");
    await expect(orderDetailPage.cancelButton).toHaveCount(0);
  });

  test("受付済みの注文で、確認ダイアログの「いいえ」を選ぶと、何も変わらない", async ({
    page,
    shopApi,
    orderDetailPage,
  }) => {
    const id = await shopApi.createOrder([{ productId: HEADLAMP, quantity: 1 }]);

    await orderDetailPage.goto(id);
    await expect(orderDetailPage.status).toHaveText("受付済み");
    const dialog = await orderDetailPage.openCancelDialog();
    await expect(dialog.root).toBeVisible();
    await dialog.dismiss();

    await expect(dialog.root).toBeHidden();
    // キャンセルの通信中はボタンが押せなくなるので、押せるままであることを確かめる
    await expect(orderDetailPage.cancelButton).toBeEnabled();
    await expect(orderDetailPage.status).toHaveText("受付済み");
    await expect(orderDetailPage.cancelledNotice).toHaveCount(0);

    // サーバーの注文も変わっていない（読み込み直しても受付済み）
    await page.reload();
    await expect(orderDetailPage.status).toHaveText("受付済み");
    await expect(orderDetailPage.cancelButton).toBeEnabled();
  });

  test("受付済みの注文で、確認ダイアログの「はい」を選ぶと、キャンセル済みになる", async ({
    shopApi,
    orderDetailPage,
  }) => {
    const id = await shopApi.createOrder([{ productId: HEADLAMP, quantity: 1 }]);

    await orderDetailPage.goto(id);
    const dialog = await orderDetailPage.openCancelDialog();
    await dialog.confirm();

    await expect(orderDetailPage.cancelledNotice).toBeVisible();
    await expect(orderDetailPage.status).toHaveText("キャンセル済み");
    await expect(orderDetailPage.cancelButton).toHaveCount(0);
  });
});
