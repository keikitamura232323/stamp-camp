import { expect, test } from "@playwright/test";

// カートに入れてから注文するまでの、通しのテスト。
// AIに「カートから注文までのE2Eテストを書いて」と頼んで出てきた、という設定の例です。
// work/pages/ にページオブジェクトがあるのに、AIは使わずに、画面の要素を直接探して書きました。
// わざと弱点を入れてあります。このファイルを直してください。

test.describe("カートから注文まで", () => {
  test("同じ品を2回カートに入れられる", async ({ page }) => {
    await page.goto("/items/7");
    await page.getByRole("button", { name: "カートに追加" }).click();
    await expect(page.getByTestId("cart-badge")).toHaveText("1");
    await page.getByRole("button", { name: "カートに追加" }).click();
    await expect(page.getByTestId("cart-badge")).toHaveText("2");

    await page
      .getByRole("navigation", { name: "メイン" })
      .getByRole("link", { name: /カート/ })
      .click();
    await expect(page.getByRole("heading", { name: "カート" })).toBeVisible();
    await expect(page.getByTestId("cart-line").first()).toContainText("寝袋");
  });

  test("寝袋1点を注文できる", async ({ page }) => {
    await page.goto("/items/7");
    await page.getByRole("button", { name: "カートに追加" }).click();
    await expect(page.getByTestId("cart-badge")).toHaveText("1");
    await page.getByRole("button", { name: "カートに追加" }).click();
    await expect(page.getByTestId("cart-badge")).toHaveText("2");

    await page
      .getByRole("navigation", { name: "メイン" })
      .getByRole("link", { name: /カート/ })
      .click();
    await page.locator(".cart-table select").first().selectOption("1");
    await expect(page.getByTestId("summary-subtotal")).toBeVisible();
    await page.getByRole("link", { name: "購入手続きへ" }).click();

    await page.getByLabel("氏名").fill("冒険 花子");
    await page.getByLabel("郵便番号").fill("123-4567");
    await page.getByLabel("都道府県").selectOption({ label: "東京都" });
    await page.getByLabel("住所").fill("はじまりの村1-2-3");
    await page.getByLabel("電話番号").fill("090-1234-5678");
    await page.getByRole("button", { name: "次へ" }).click();

    await page.getByRole("radio", { name: /^銀行振込/ }).check();
    await page.getByRole("button", { name: "次へ" }).click();

    await expect(page.getByRole("heading", { name: "ご注文内容の確認" })).toBeVisible();
    await expect(page.getByTestId("review-line").first()).toContainText("寝袋");
    await page.getByRole("button", { name: "注文を確定する" }).click();

    await expect(page.getByRole("heading", { name: "注文完了" })).toBeVisible();
    await expect(page.getByTestId("order-number")).toBeVisible();
  });
});
