import { expect, test } from "./fixtures.ts";
import type { CartPage } from "./pages/cart-page.ts";
import type { Shop } from "./pages/shop.ts";
import type { StoredCartLine } from "./pages/cart-storage.ts";

// カート、クーポン、金額（docs/prep/01）の動作確認。学習者向けの問題ではなく、こちらの確認用。
// 商品（docs/prep/05）：1 LEDランタン 3,480円、2 オイルランタン 2,980円、4 ヘッドライト 1,985円、
// 5 たいまつ 980円、7 寝袋 5,000円

// カートの中身を用意してから、カートを開く
async function openCartWith(
  { cartStorage, cartPage }: Pick<Shop, "cartStorage" | "cartPage">,
  lines: StoredCartLine[],
): Promise<CartPage> {
  await cartStorage.seed(lines);
  await cartPage.goto();
  return cartPage;
}

test.describe("カート", () => {
  test("空のときは案内を出し、購入手続きへ進めない", async ({ cartPage }) => {
    await cartPage.goto();
    await expect(cartPage.emptyMessage).toBeVisible();
    await expect(cartPage.checkoutLink).toHaveCount(0);
  });

  test("詳細画面から追加した商品が、カートに出る", async ({ productDetailPage, header }) => {
    await productDetailPage.goto(4);
    await productDetailPage.addToCart(2);
    const cart = await header.openCart();
    await expect(cart.lines).toHaveCount(1);
    await expect(cart.line("ヘッドライト").quantity).toHaveValue("2");
    await expect(cart.line("ヘッドライト").lineTotal).toHaveText("3,970円");
    await expect(cart.subtotal).toHaveText("3,970円");
    await expect(cart.shipping).toHaveText("500円");
    await expect(cart.total).toHaveText("4,470円");
  });

  test("数量を変えると、金額とバッジが変わる", async ({ cartStorage, cartPage, header }) => {
    const cart = await openCartWith({ cartStorage, cartPage }, [{ productId: 5, quantity: 1 }]);
    await cart.line("たいまつ").setQuantity(3);
    await expect(cart.total).toHaveText("3,440円");
    await expect(header.cartBadge).toHaveText("3");
  });

  test("押した行が消え、最後の行を消すと空になる", async ({ cartStorage, cartPage, header }) => {
    const cart = await openCartWith({ cartStorage, cartPage }, [
      { productId: 5, quantity: 1 },
      { productId: 4, quantity: 1 },
    ]);
    await cart.line("ヘッドライト").remove();
    await expect(cart.lines).toHaveCount(1);
    await expect(cart.lines).toContainText("たいまつ");
    await cart.line("たいまつ").remove();
    await expect(cart.emptyMessage).toBeVisible();
    await expect(header.cartBadge).toHaveCount(0);
  });

  test("再読み込みしても、カートと適用中のクーポンが残る", async ({
    page,
    cartStorage,
    cartPage,
  }) => {
    const cart = await openCartWith({ cartStorage, cartPage }, [{ productId: 4, quantity: 1 }]);
    await cart.applyCoupon("WELCOME10");
    await expect(cart.appliedCoupon).toContainText("WELCOME10");
    await page.reload();
    await expect(cart.appliedCoupon).toContainText("WELCOME10");
    await expect(cart.discount).toHaveText("-198円");
  });

  test("割引後小計がちょうど5,000円なら送料0円", async ({ cartStorage, cartPage }) => {
    const cart = await openCartWith({ cartStorage, cartPage }, [{ productId: 7, quantity: 1 }]);
    await expect(cart.shipping).toHaveText("0円");
    await expect(cart.total).toHaveText("5,000円");
  });
});

test.describe("クーポン", () => {
  test("WELCOME10 は10%引きで、1円未満は切り捨て", async ({ cartStorage, cartPage }) => {
    const cart = await openCartWith({ cartStorage, cartPage }, [{ productId: 4, quantity: 1 }]);
    await cart.applyCoupon(" welcome10 ");
    await expect(cart.discount).toHaveText("-198円");
    await expect(cart.total).toHaveText("2,287円");
    await expect(cart.couponCode).toHaveValue("");
  });

  test("使えないクーポンには理由を出し、適用済みのクーポンは変えない", async ({
    cartStorage,
    cartPage,
  }) => {
    const cart = await openCartWith({ cartStorage, cartPage }, [{ productId: 1, quantity: 1 }]);
    await cart.applyCoupon("CAMP500");
    await expect(cart.appliedCoupon).toContainText("CAMP500");
    await cart.applyCoupon("OLDMAP");
    await expect(cart.couponMessage).toHaveText("このクーポンは有効期限が切れています");
    await cart.applyCoupon("NOPE");
    await expect(cart.couponMessage).toHaveText("クーポンが見つかりません");
    await expect(cart.appliedCoupon).toContainText("CAMP500");
    await expect(cart.discount).toHaveText("-500円");
  });

  test("別のクーポンを適用すると置き換わり、外すと割引が消える", async ({
    cartStorage,
    cartPage,
  }) => {
    const cart = await openCartWith({ cartStorage, cartPage }, [{ productId: 1, quantity: 1 }]);
    await cart.applyCoupon("CAMP500");
    await expect(cart.discount).toHaveText("-500円");
    await cart.applyCoupon("WELCOME10");
    await expect(cart.discount).toHaveText("-348円");
    await cart.removeCoupon();
    await expect(cart.discount).toHaveCount(0);
    await expect(cart.total).toHaveText("3,980円");
  });

  test("3,000円未満では CAMP500 を使えない", async ({ cartStorage, cartPage }) => {
    const cart = await openCartWith({ cartStorage, cartPage }, [{ productId: 2, quantity: 1 }]);
    await cart.applyCoupon("CAMP500");
    await expect(cart.couponMessage).toHaveText("このクーポンは小計3,000円以上で使えます");
  });

  test("条件を下回ると、クーポンが自動で外れて理由を出す", async ({ cartStorage, cartPage }) => {
    const cart = await openCartWith({ cartStorage, cartPage }, [{ productId: 5, quantity: 4 }]); // 3,920円
    await cart.applyCoupon("CAMP500");
    await expect(cart.discount).toHaveText("-500円");
    await cart.line("たいまつ").setQuantity(3); // 2,940円
    await expect(cart.couponMessage).toHaveText(
      "小計が3,000円未満になったため、クーポン「CAMP500」を外しました",
    );
    await expect(cart.appliedCoupon).toHaveCount(0);
    await expect(cart.total).toHaveText("3,440円");
  });

  test("空欄のまま適用すると、入力を促す", async ({ cartStorage, cartPage }) => {
    const cart = await openCartWith({ cartStorage, cartPage }, [{ productId: 1, quantity: 1 }]);
    await cart.applyCoupon("");
    await expect(cart.couponMessage).toHaveText("クーポンコードを入力してください");
  });

  test("適用の通信に失敗したら文言を出し、適用済みのクーポンは変えない", async ({
    cartStorage,
    cartPage,
    networkFaults,
  }) => {
    const cart = await openCartWith({ cartStorage, cartPage }, [{ productId: 1, quantity: 1 }]);
    await cart.applyCoupon("CAMP500");
    await expect(cart.appliedCoupon).toContainText("CAMP500");
    await networkFaults.failCouponApply();
    await cart.applyCoupon("WELCOME10");
    await expect(cart.couponMessage).toHaveText("通信に失敗しました。もう一度お試しください");
    await expect(cart.appliedCoupon).toContainText("CAMP500");
  });
});

test.describe("サーバー側の壊した版（金額）", () => {
  test("price-01：ヘッドライトの10%引きが199円になる", async ({ openVariantShop }) => {
    const cart = await openCartWith(await openVariantShop("price-01"), [
      { productId: 4, quantity: 1 },
    ]);
    await cart.applyCoupon("WELCOME10");
    await expect(cart.discount).toHaveText("-199円");
  });

  test("price-02：ちょうど5,000円で送料がかかる", async ({ openVariantShop }) => {
    const cart = await openCartWith(await openVariantShop("price-02"), [
      { productId: 7, quantity: 1 },
    ]);
    await expect(cart.shipping).toHaveText("500円");
  });

  test("price-04：期限切れの OLDMAP が通る", async ({ openVariantShop }) => {
    const cart = await openCartWith(await openVariantShop("price-04"), [
      { productId: 7, quantity: 1 },
    ]);
    await cart.applyCoupon("OLDMAP");
    await expect(cart.appliedCoupon).toContainText("OLDMAP");
    await expect(cart.couponMessage).toHaveCount(0);
  });
});
