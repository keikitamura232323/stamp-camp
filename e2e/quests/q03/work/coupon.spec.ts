import { expect, test } from "./fixtures.ts";

// coupon.feature の受け入れ条件から、AIが書いたテストの例です。
// 書き方はていねいですが、受け入れ条件をすべて網羅しているでしょうか。

const HEADLAMP = 4; // ヘッドライト 1,985円

test.describe("クーポン", () => {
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
  });

  test("条件の小計に足りないクーポンは使えない", async ({ cartPage }) => {
    await cartPage.applyCoupon("CAMP500");
    await expect(cartPage.couponMessage).toHaveText("このクーポンは小計3,000円以上で使えます");
  });
});
