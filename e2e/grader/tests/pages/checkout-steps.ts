import type { Locator, Page } from "@playwright/test";

// 購入フォームの上部の、今どのステップかの表示（部品）
export class CheckoutSteps {
  readonly current: Locator;

  constructor(page: Page) {
    this.current = page.getByRole("list", { name: "購入の手順" }).locator('[aria-current="step"]');
  }
}
