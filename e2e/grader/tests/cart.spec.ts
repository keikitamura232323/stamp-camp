import { expect, test, type Page } from "@playwright/test";
import { SERVER_VARIANT_PORTS } from "../playwright.config.ts";

// カート、クーポン、金額（docs/prep/01）の動作確認。学習者向けの問題ではなく、こちらの確認用。
// 商品（docs/prep/05）：1 LEDランタン 3,480円、2 オイルランタン 2,980円、4 ヘッドライト 1,985円、
// 5 たいまつ 980円、7 寝袋 5,000円

type Line = { productId: number; quantity: number };

// カートの中身を localStorage に直接入れてから、カートを開く
async function openCart(page: Page, lines: Line[], baseURL = "") {
  await page.goto(`${baseURL}/`);
  await page.evaluate((value) => {
    localStorage.setItem("stamp-camp-cart", JSON.stringify(value));
  }, lines);
  await page.goto(`${baseURL}/cart`);
}

async function applyCoupon(page: Page, code: string) {
  await page.getByLabel("クーポンコード").fill(code);
  await page.getByRole("button", { name: "適用する" }).click();
}

test.describe("カート", () => {
  test("空のときは案内を出し、購入手続きへ進めない", async ({ page }) => {
    await page.goto("/cart");
    await expect(page.getByText("カートは空です")).toBeVisible();
    await expect(page.getByRole("link", { name: "購入手続きへ" })).toHaveCount(0);
  });

  test("詳細画面から追加した商品が、カートに出る", async ({ page }) => {
    await page.goto("/items/4");
    await page.getByLabel("数量").selectOption("2");
    await page.getByRole("button", { name: "カートに追加" }).click();
    await page.getByRole("link", { name: /カート/ }).click();
    await expect(page.getByTestId("cart-line")).toHaveCount(1);
    await expect(page.getByLabel("ヘッドライトの数量")).toHaveValue("2");
    await expect(page.getByTestId("cart-line-total")).toHaveText("3,970円");
    await expect(page.getByTestId("summary-subtotal")).toHaveText("3,970円");
    await expect(page.getByTestId("summary-shipping")).toHaveText("500円");
    await expect(page.getByTestId("summary-total")).toHaveText("4,470円");
  });

  test("数量を変えると、金額とバッジが変わる", async ({ page }) => {
    await openCart(page, [{ productId: 5, quantity: 1 }]);
    await page.getByLabel("たいまつの数量").selectOption("3");
    await expect(page.getByTestId("summary-total")).toHaveText("3,440円");
    await expect(page.getByTestId("cart-badge")).toHaveText("3");
  });

  test("押した行が消え、最後の行を消すと空になる", async ({ page }) => {
    await openCart(page, [
      { productId: 5, quantity: 1 },
      { productId: 4, quantity: 1 },
    ]);
    await page.getByRole("button", { name: "ヘッドライトを削除" }).click();
    await expect(page.getByTestId("cart-line")).toHaveCount(1);
    await expect(page.getByTestId("cart-line")).toContainText("たいまつ");
    await page.getByRole("button", { name: "たいまつを削除" }).click();
    await expect(page.getByText("カートは空です")).toBeVisible();
    await expect(page.getByTestId("cart-badge")).toHaveCount(0);
  });

  test("再読み込みしても、カートと適用中のクーポンが残る", async ({ page }) => {
    await openCart(page, [{ productId: 4, quantity: 1 }]);
    await applyCoupon(page, "WELCOME10");
    await expect(page.getByTestId("applied-coupon")).toContainText("WELCOME10");
    await page.reload();
    await expect(page.getByTestId("applied-coupon")).toContainText("WELCOME10");
    await expect(page.getByTestId("summary-discount")).toHaveText("-198円");
  });

  test("割引後小計がちょうど5,000円なら送料0円", async ({ page }) => {
    await openCart(page, [{ productId: 7, quantity: 1 }]);
    await expect(page.getByTestId("summary-shipping")).toHaveText("0円");
    await expect(page.getByTestId("summary-total")).toHaveText("5,000円");
  });
});

test.describe("クーポン", () => {
  test("WELCOME10 は10%引きで、1円未満は切り捨て", async ({ page }) => {
    await openCart(page, [{ productId: 4, quantity: 1 }]);
    await applyCoupon(page, " welcome10 ");
    await expect(page.getByTestId("summary-discount")).toHaveText("-198円");
    await expect(page.getByTestId("summary-total")).toHaveText("2,287円");
    await expect(page.getByLabel("クーポンコード")).toHaveValue("");
  });

  test("使えないクーポンには理由を出し、適用済みのクーポンは変えない", async ({ page }) => {
    await openCart(page, [{ productId: 1, quantity: 1 }]);
    await applyCoupon(page, "CAMP500");
    await expect(page.getByTestId("applied-coupon")).toContainText("CAMP500");
    await applyCoupon(page, "OLDMAP");
    await expect(page.getByRole("alert")).toHaveText("このクーポンは有効期限が切れています");
    await applyCoupon(page, "NOPE");
    await expect(page.getByRole("alert")).toHaveText("クーポンが見つかりません");
    await expect(page.getByTestId("applied-coupon")).toContainText("CAMP500");
    await expect(page.getByTestId("summary-discount")).toHaveText("-500円");
  });

  test("別のクーポンを適用すると置き換わり、外すと割引が消える", async ({ page }) => {
    await openCart(page, [{ productId: 1, quantity: 1 }]);
    await applyCoupon(page, "CAMP500");
    await expect(page.getByTestId("summary-discount")).toHaveText("-500円");
    await applyCoupon(page, "WELCOME10");
    await expect(page.getByTestId("summary-discount")).toHaveText("-348円");
    await page.getByRole("button", { name: "外す" }).click();
    await expect(page.getByTestId("summary-discount")).toHaveCount(0);
    await expect(page.getByTestId("summary-total")).toHaveText("3,980円");
  });

  test("3,000円未満では CAMP500 を使えない", async ({ page }) => {
    await openCart(page, [{ productId: 2, quantity: 1 }]);
    await applyCoupon(page, "CAMP500");
    await expect(page.getByRole("alert")).toHaveText("このクーポンは小計3,000円以上で使えます");
  });

  test("条件を下回ると、クーポンが自動で外れて理由を出す", async ({ page }) => {
    await openCart(page, [{ productId: 5, quantity: 4 }]); // 3,920円
    await applyCoupon(page, "CAMP500");
    await expect(page.getByTestId("summary-discount")).toHaveText("-500円");
    await page.getByLabel("たいまつの数量").selectOption("3"); // 2,940円
    await expect(page.getByRole("alert")).toHaveText(
      "小計が3,000円未満になったため、クーポン「CAMP500」を外しました",
    );
    await expect(page.getByTestId("applied-coupon")).toHaveCount(0);
    await expect(page.getByTestId("summary-total")).toHaveText("3,440円");
  });

  test("空欄のまま適用すると、入力を促す", async ({ page }) => {
    await openCart(page, [{ productId: 1, quantity: 1 }]);
    await page.getByRole("button", { name: "適用する" }).click();
    await expect(page.getByRole("alert")).toHaveText("クーポンコードを入力してください");
  });

  test("適用の通信に失敗したら文言を出し、適用済みのクーポンは変えない", async ({ page }) => {
    await openCart(page, [{ productId: 1, quantity: 1 }]);
    await applyCoupon(page, "CAMP500");
    await expect(page.getByTestId("applied-coupon")).toContainText("CAMP500");
    await page.route("**/api/cart/coupon", (route) => route.fulfill({ status: 500, body: "x" }));
    await applyCoupon(page, "WELCOME10");
    await expect(page.getByRole("alert")).toHaveText("通信に失敗しました。もう一度お試しください");
    await expect(page.getByTestId("applied-coupon")).toContainText("CAMP500");
  });
});

test.describe("サーバー側の壊した版（金額）", () => {
  const url = (variant: keyof typeof SERVER_VARIANT_PORTS) =>
    `http://127.0.0.1:${SERVER_VARIANT_PORTS[variant]}`;

  test("price-01：ヘッドライトの10%引きが199円になる", async ({ page }) => {
    await openCart(page, [{ productId: 4, quantity: 1 }], url("price-01"));
    await applyCoupon(page, "WELCOME10");
    await expect(page.getByTestId("summary-discount")).toHaveText("-199円");
  });

  test("price-02：ちょうど5,000円で送料がかかる", async ({ page }) => {
    await openCart(page, [{ productId: 7, quantity: 1 }], url("price-02"));
    await expect(page.getByTestId("summary-shipping")).toHaveText("500円");
  });

  test("price-04：期限切れの OLDMAP が通る", async ({ page }) => {
    await openCart(page, [{ productId: 7, quantity: 1 }], url("price-04"));
    await applyCoupon(page, "OLDMAP");
    await expect(page.getByTestId("applied-coupon")).toContainText("OLDMAP");
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
});
