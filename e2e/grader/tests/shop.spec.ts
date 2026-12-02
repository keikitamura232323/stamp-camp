import { expect, test } from "@playwright/test";

// 練習用ショップの画面が、仕様（docs/prep/01）どおりに動くかの確認。
// 学習者向けの問題ではなく、こちらの動作確認用。

test.describe("商品一覧", () => {
  test("既定はおすすめ順で30点を出す", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("result-count")).toHaveText("30件");
    await expect(page.getByTestId("product-card").first()).toContainText("LEDランタン");
  });

  test("検索語で絞り込み、URLにも残る", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("商品名で探す").fill("  led ");
    await expect(page.getByTestId("product-card")).toHaveCount(1);
    await expect(page.getByTestId("product-card")).toContainText("LEDランタン");
    await expect(page).toHaveURL(/q=/);
  });

  test("条件はURLから復元される", async ({ page }) => {
    await page.goto("/?category=light&category=food&inStock=true&sort=price_desc");
    await expect(page.getByLabel("灯り")).toBeChecked();
    await expect(page.getByLabel("食料")).toBeChecked();
    await expect(page.getByLabel("在庫ありのみ")).toBeChecked();
    await expect(page.getByLabel("並び替え")).toHaveValue("price_desc");
    await expect(page.getByTestId("result-count")).toHaveText("10件");
    await expect(page.getByTestId("product-price").first()).toHaveText("3,480円");
  });

  test("価格帯は両端を含む", async ({ page }) => {
    await page.goto("/?sort=price_asc");
    await page.getByLabel("下限").fill("1000");
    await page.getByLabel("上限").fill("5000");
    await expect(page.getByTestId("product-price").first()).toHaveText("1,000円");
    await expect(page.getByTestId("product-price").last()).toHaveText("5,000円");
  });

  test("下限が上限より大きいと、検索せずに理由を出す", async ({ page }) => {
    await page.goto("/?minPrice=5000&maxPrice=1000");
    await expect(page.getByRole("alert")).toHaveText("価格の下限は上限以下にしてください");
    await expect(page.getByTestId("product-card")).toHaveCount(0);
  });

  test("0件のときは案内を出す", async ({ page }) => {
    await page.goto("/?q=%E3%83%89%E3%83%A9%E3%82%B4%E3%83%B3");
    await expect(page.getByText("条件に合う品が見つかりません")).toBeVisible();
  });

  test("通信に失敗したら、文言と再読み込みのボタンを出す", async ({ page }) => {
    let fail = true;
    await page.route("**/api/products*", (route) =>
      fail ? route.fulfill({ status: 500, body: "error" }) : route.continue(),
    );
    await page.goto("/");
    await expect(page.getByText("通信に失敗しました。もう一度お試しください")).toBeVisible();
    fail = false;
    await page.getByRole("button", { name: "もう一度読み込む" }).click();
    await expect(page.getByTestId("result-count")).toHaveText("30件");
  });
});

test.describe("商品詳細とカートへの追加", () => {
  test("一覧から詳細を開き、カートに追加するとバッジが合計数量になる", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "寝袋" }).click();
    await expect(page).toHaveURL(/\/items\/7$/);
    await expect(page.getByRole("heading", { name: "寝袋" })).toBeVisible();
    await expect(page.getByTestId("stock-status")).toHaveText("在庫あり（残り6点）");

    await page.getByLabel("数量").selectOption("2");
    await page.getByRole("button", { name: "カートに追加" }).click();
    await expect(page.getByRole("status")).toHaveText("カートに追加しました");
    await expect(page.getByTestId("cart-badge")).toHaveText("2");

    await page.getByRole("button", { name: "カートに追加" }).click();
    await expect(page.getByTestId("cart-badge")).toHaveText("4");

    await page.reload();
    await expect(page.getByTestId("cart-badge")).toHaveText("4");
  });

  test("数量は在庫数と10の小さい方まで選べる", async ({ page }) => {
    await page.goto("/items/8"); // テント（在庫3）
    await expect(page.getByLabel("数量").locator("option")).toHaveCount(3);
    await page.goto("/items/13"); // 携帯食（在庫20）
    await expect(page.getByLabel("数量").locator("option")).toHaveCount(10);
  });

  test("在庫切れの商品はカートに追加できない", async ({ page }) => {
    await page.goto("/items/11");
    await expect(page.getByTestId("stock-status")).toHaveText("在庫切れ");
    await expect(page.getByRole("button", { name: "カートに追加" })).toBeDisabled();
  });

  test("ない商品は「商品が見つかりません」", async ({ page }) => {
    await page.goto("/items/999");
    await expect(page.getByRole("heading", { name: "商品が見つかりません" })).toBeVisible();
  });
});
