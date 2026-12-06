import type { Locator, Page } from "@playwright/test";
import { OrderHistoryPage } from "./order-history-page.ts";

// 注文完了（/orders/:id/complete）
export class OrderCompletePage {
  readonly #page: Page;
  readonly heading: Locator;
  readonly orderNumber: Locator;
  readonly orderHistoryLink: Locator;

  constructor(page: Page) {
    this.#page = page;
    this.heading = page.getByRole("heading", { name: "注文完了" });
    this.orderNumber = page.getByTestId("order-number");
    this.orderHistoryLink = page.getByRole("link", { name: "注文履歴へ" });
  }

  async openOrderHistory(): Promise<OrderHistoryPage> {
    await this.orderHistoryLink.click();
    return new OrderHistoryPage(this.#page);
  }
}
