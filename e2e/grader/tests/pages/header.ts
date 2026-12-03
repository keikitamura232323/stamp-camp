import type { Locator, Page } from "@playwright/test";
import { CartPage } from "./cart-page.ts";
import { OrderHistoryPage } from "./order-history-page.ts";

// 共通ヘッダー（部品）
export class Header {
  readonly #page: Page;
  readonly cartLink: Locator;
  // カートの合計数量のバッジ。カートが空のときは出ない
  readonly cartBadge: Locator;
  readonly ordersLink: Locator;

  constructor(page: Page) {
    this.#page = page;
    const nav = page.getByRole("navigation", { name: "メイン" });
    this.cartLink = nav.getByRole("link", { name: /カート/ });
    this.cartBadge = page.getByTestId("cart-badge");
    this.ordersLink = nav.getByRole("link", { name: "注文履歴" });
  }

  async openOrderHistory(): Promise<OrderHistoryPage> {
    await this.ordersLink.click();
    return new OrderHistoryPage(this.#page);
  }

  async openCart(): Promise<CartPage> {
    await this.cartLink.click();
    return new CartPage(this.#page);
  }
}
