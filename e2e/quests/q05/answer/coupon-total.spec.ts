// q05 の模範解答。work/ に置くときは、読み込み先を ./fixtures.ts に変えてください。
import { expect, test } from "../work/fixtures.ts";

const HEADLAMP = 4; // ヘッドライト 1,985円
const SLEEPING_BAG = 7; // 寝袋 5,000円
const FOREST_MAP = 25; // 近くの森の地図 500円

test.describe("クーポンを適用したときの金額", () => {
  test("WELCOME10 で10%引き（1円未満は切り捨て）になる", async ({ productDetailPage, header }) => {
    await productDetailPage.goto(HEADLAMP);
    await productDetailPage.addToCart(1);
    const cart = await header.openCart();
    // 適用する前の金額を確かめておく（適用したあとに、古い金額のままでないことが分かる）
    await expect(cart.total).toHaveText("2,485円");

    await cart.applyCoupon("WELCOME10");
    // 適用中のクーポンが出て、金額が計算し直されるまで、ロケーターのまま待つ
    await expect(cart.appliedCoupon).toContainText("WELCOME10");
    await expect(cart.discount).toHaveText("-198円");
    await expect(cart.total).toHaveText("2,287円");
  });

  test("割引後の小計がちょうど5,000円なら、送料は無料", async ({ productDetailPage, header }) => {
    await productDetailPage.goto(SLEEPING_BAG);
    await productDetailPage.addToCart(1);
    await expect(header.cartBadge).toHaveText("1");
    await productDetailPage.goto(FOREST_MAP);
    await productDetailPage.addToCart(1);
    await expect(header.cartBadge).toHaveText("2");
    const cart = await header.openCart();
    await expect(cart.total).toHaveText("5,500円");

    await cart.applyCoupon("CAMP500");
    await expect(cart.discount).toHaveText("-500円");
    // 割引後の小計 5,000円は「5,000円以上」なので、送料は0円
    await expect(cart.shipping).toHaveText("0円");
    await expect(cart.total).toHaveText("5,000円");
  });
});
