import { expect, test } from "./fixtures.ts";

// カートの金額（クーポンの割引と送料）のテスト。
// AIに「クーポンを適用したときの金額のテストを書いて」と頼んで出てきた、という設定の例です。
// たまに落ちます。わざと弱点を入れてあります。このファイルを直してください。

const HEADLAMP = 4; // ヘッドライト 1,985円
const SLEEPING_BAG = 7; // 寝袋 5,000円
const FOREST_MAP = 25; // 近くの森の地図 500円

test.describe("クーポンを適用したときの金額", () => {
  test("WELCOME10 で10%引き（1円未満は切り捨て）になる", async ({
    page,
    productDetailPage,
    header,
  }) => {
    await productDetailPage.goto(HEADLAMP);
    await productDetailPage.addToCart(1);
    const cart = await header.openCart();
    await cart.applyCoupon("WELCOME10");

    // 金額の計算を待つ
    await page.waitForTimeout(700);
    // 1,985円 − 198円（198.5円の切り捨て）＋ 送料500円
    expect(await cart.total.textContent()).toBe("2,287円");
  });

  test("割引後の小計がちょうど5,000円なら、送料は無料", async ({
    page,
    productDetailPage,
    header,
  }) => {
    await productDetailPage.goto(SLEEPING_BAG);
    await productDetailPage.addToCart(1);
    await productDetailPage.goto(FOREST_MAP);
    await productDetailPage.addToCart(1);
    const cart = await header.openCart();
    await cart.applyCoupon("CAMP500");

    // 金額の計算を待つ（品が2つあるので、少し長めに）
    await page.waitForTimeout(850);
    // 5,500円 − 500円 ＝ 5,000円。5,000円以上は送料無料
    expect(await cart.shipping.textContent()).toBe("0円");
    expect(await cart.total.textContent()).toBe("5,000円");
  });
});
