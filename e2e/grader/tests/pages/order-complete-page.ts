import type { Locator, Page } from "@playwright/test";

// 注文完了（/orders/:id/complete）
export class OrderCompletePage {
  readonly heading: Locator;
  readonly orderNumber: Locator;
  readonly orderHistoryLink: Locator;

  constructor(page: Page) {
    this.heading = page.getByRole("heading", { name: "注文完了" });
    this.orderNumber = page.getByTestId("order-number");
    this.orderHistoryLink = page.getByRole("link", { name: "注文履歴へ" });
  }
}
