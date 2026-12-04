import { test } from "@playwright/test";

test("押すだけ", async ({ page }) => {
  await page.goto("/items/7");
  await page.getByRole("button", { name: "カートに追加" }).click();
});
