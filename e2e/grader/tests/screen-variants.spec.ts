import { expect, test, type Page } from "@playwright/test";
import { SCREEN_VARIANT_PORTS } from "../playwright.config.ts";

// 画面側の壊した版が、docs/prep/02 のとおりに壊れているか。
// 正常版でも同じ手順を流し、正常版では壊れていないことも確かめる。
const url = (variant: keyof typeof SCREEN_VARIANT_PORTS) =>
  `http://127.0.0.1:${SCREEN_VARIANT_PORTS[variant]}`;

async function addTwice(page: Page, base: string) {
  await page.goto(`${base}/items/1`);
  await page.getByRole("button", { name: "カートに追加" }).click();
  await expect(page.getByRole("status")).toHaveText("カートに追加しました");
  await page.getByLabel("数量").selectOption("2");
  await page.getByRole("button", { name: "カートに追加" }).click();
}

test("cart-01：同じ商品を2回追加すると、行が2つになる", async ({ page, baseURL, browser }) => {
  await addTwice(page, baseURL ?? "");
  const normal = await page.evaluate(() => localStorage.getItem("stamp-camp-cart"));
  expect(JSON.parse(normal ?? "[]")).toEqual([{ productId: 1, quantity: 3 }]);

  const other = await browser.newPage();
  await addTwice(other, url("cart-01"));
  await expect(other.getByTestId("cart-badge")).toHaveText("3");
  const broken = await other.evaluate(() => localStorage.getItem("stamp-camp-cart"));
  expect(JSON.parse(broken ?? "[]")).toEqual([
    { productId: 1, quantity: 1 },
    { productId: 1, quantity: 2 },
  ]);
  await other.close();
});

test("cart-02：バッジが合計数量ではなく種類数になる", async ({ page, baseURL }) => {
  for (const [base, expected] of [
    [baseURL ?? "", "2"],
    [url("cart-02"), "1"],
  ] as const) {
    await page.goto(`${base}/items/7`);
    await page.getByLabel("数量").selectOption("2");
    await page.getByRole("button", { name: "カートに追加" }).click();
    await expect(page.getByTestId("cart-badge")).toHaveText(expected);
  }
});

test("error-01：商品一覧の取得に失敗しても、エラーを出さず読み込み中のまま", async ({
  page,
  baseURL,
}) => {
  await page.route("**/api/products*", (route) => route.fulfill({ status: 500, body: "error" }));

  await page.goto(baseURL ?? "");
  await expect(page.getByText("通信に失敗しました。もう一度お試しください")).toBeVisible();

  await page.goto(url("error-01"));
  await expect(page.getByRole("status")).toHaveText("読み込み中");
  await expect(page.getByText("通信に失敗しました。もう一度お試しください")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "もう一度読み込む" })).toHaveCount(0);
});

test("画面側の壊した版でも、壊していない機能は正常版と同じに動く", async ({ page }) => {
  for (const variant of Object.keys(
    SCREEN_VARIANT_PORTS,
  ) as (keyof typeof SCREEN_VARIANT_PORTS)[]) {
    await page.goto(`${url(variant)}/?q=led`);
    await expect(page.getByTestId("product-card")).toHaveCount(1);
    await expect(page.getByTestId("product-card")).toContainText("LEDランタン");
  }
});
