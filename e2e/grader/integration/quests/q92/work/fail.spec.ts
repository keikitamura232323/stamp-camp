import { expect, test } from "@playwright/test";

test("ありえない数を待つ", async ({ page }) => {
  await page.goto("/items/7");
  await page.getByRole("button", { name: "カートに追加" }).click();
  await expect(page.getByTestId("cart-badge")).toHaveText("99", { timeout: 2000 });
});
