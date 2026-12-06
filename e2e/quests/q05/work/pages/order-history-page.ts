import type { Locator, Page } from "@playwright/test";
import { OrderDetailPage } from "./order-detail-page.ts";

// 注文履歴の1行（部品）
export class OrderRow {
  readonly root: Locator;
  readonly link: Locator;
  readonly total: Locator;
  readonly status: Locator;

  constructor(root: Locator) {
    this.root = root;
    this.link = root.getByRole("link");
    this.total = root.getByTestId("order-total");
    this.status = root.getByTestId("order-status");
  }
}

// 注文履歴（/orders）
export class OrderHistoryPage {
  readonly #page: Page;
  readonly heading: Locator;
  readonly rows: Locator;
  // 注文番号のリンク（並び順を確かめるときに使う）
  readonly orderNumbers: Locator;

  constructor(page: Page) {
    this.#page = page;
    this.heading = page.getByRole("heading", { name: "注文履歴" });
    this.rows = page.getByTestId("order-row");
    this.orderNumbers = this.rows.getByRole("link");
  }

  async goto(): Promise<void> {
    await this.#page.goto("/orders");
  }

  row(orderNumber: string): OrderRow {
    return new OrderRow(this.rows.filter({ hasText: orderNumber }));
  }

  async openOrder(orderNumber: string): Promise<OrderDetailPage> {
    await this.row(orderNumber).link.click();
    return new OrderDetailPage(this.#page);
  }
}
