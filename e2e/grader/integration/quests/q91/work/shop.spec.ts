import { expect, test } from "@playwright/test";

test("カートのバッジは合計数量", async ({ page }) => {
  await page.goto("/items/7");
  await page.getByLabel("数量").selectOption("2");
  await page.getByRole("button", { name: "カートに追加" }).click();
  await expect(page.getByTestId("cart-badge")).toHaveText("2");
});

test("在庫ありのみで、在庫切れの商品が消える", async ({ page }) => {
  await page.goto("/?inStock=true");
  await expect(page.getByTestId("result-count")).toHaveText("26件");
});
