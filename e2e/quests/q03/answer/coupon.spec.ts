// q03 の模範解答。work/ に置くときは、読み込み先を ./fixtures.ts に変えてください。
import { expect, test } from "../work/fixtures.ts";

const HEADLAMP = 4; // ヘッドライト 1,985円

test.describe("クーポン", () => {
  // 背景：カートにヘッドライトが1点ある
  test.beforeEach(async ({ cartStorage, cartPage }) => {
    await cartStorage.seed([{ productId: HEADLAMP, quantity: 1 }]);
    await cartPage.goto();
    await expect(cartPage.total).toHaveText("2,485円");
  });

  test("小計の10%引きのクーポンを使う", async ({ cartPage }) => {
    await cartPage.applyCoupon("WELCOME10");
    await expect(cartPage.discount).toHaveText("-198円");
    await expect(cartPage.total).toHaveText("2,287円");
  });

  test("存在しないクーポンは使えない", async ({ cartPage }) => {
    await cartPage.applyCoupon("NOPE");
    await expect(cartPage.couponMessage).toHaveText("クーポンが見つかりません");
    await expect(cartPage.total).toHaveText("2,485円");
  });

  // AIのテストに足りなかったシナリオ
  test("期限切れのクーポンは使えない", async ({ cartPage }) => {
    await cartPage.applyCoupon("OLDMAP");
    await expect(cartPage.couponMessage).toHaveText("このクーポンは有効期限が切れています");
    await expect(cartPage.appliedCoupon).toHaveCount(0);
    await expect(cartPage.total).toHaveText("2,485円");
  });

  test("条件の小計に足りないクーポンは使えない", async ({ cartPage }) => {
    await cartPage.applyCoupon("CAMP500");
    await expect(cartPage.couponMessage).toHaveText("このクーポンは小計3,000円以上で使えます");
    await expect(cartPage.total).toHaveText("2,485円");
  });
});
