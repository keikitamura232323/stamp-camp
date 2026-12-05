// q02 の指示から書けるテストの例。work/ に置くときは、読み込み先を ./fixtures.ts に変えてください。
import { expect, test } from "../work/fixtures.ts";

const SLEEPING_BAG = 7; // 寝袋
const RATIONS = 13; // 携帯食（3日分）

test.describe("カートに追加", () => {
  test("同じ品を2回追加すると、行は1つのまま数量が足される", async ({
    productDetailPage,
    header,
  }) => {
    await productDetailPage.goto(SLEEPING_BAG);
    await productDetailPage.addToCart(2);
    await expect(header.cartBadge).toHaveText("2");
    await productDetailPage.addToCart(1);
    await expect(header.cartBadge).toHaveText("3");

    const cart = await header.openCart();
    await expect(cart.lines).toHaveCount(1);
    await expect(cart.line("寝袋").quantity).toHaveValue("3");
  });

  test("ヘッダーのバッジは、品の種類の数ではなく合計数量", async ({
    productDetailPage,
    header,
  }) => {
    await productDetailPage.goto(SLEEPING_BAG);
    // カートが空のうちは、バッジを出さない
    await expect(productDetailPage.heading).toHaveText("寝袋");
    await expect(header.cartBadge).toHaveCount(0);
    await productDetailPage.addToCart(2);
    await expect(header.cartBadge).toHaveText("2");

    await productDetailPage.goto(RATIONS);
    await productDetailPage.addToCart(1);
    await expect(header.cartBadge).toHaveText("3");
  });
});
