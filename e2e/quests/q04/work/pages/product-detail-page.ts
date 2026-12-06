import type { Locator, Page } from "@playwright/test";

// 商品詳細（/items/:id）
export class ProductDetailPage {
  readonly #page: Page;
  readonly heading: Locator;
  readonly price: Locator;
  readonly stockStatus: Locator;
  readonly quantity: Locator;
  readonly quantityOptions: Locator;
  readonly addButton: Locator;
  readonly addedNotice: Locator;
  readonly notFoundHeading: Locator;

  constructor(page: Page) {
    this.#page = page;
    this.heading = page.getByRole("heading", { level: 1 });
    this.price = page.getByTestId("product-price");
    this.stockStatus = page.getByTestId("stock-status");
    this.quantity = page.getByLabel("数量");
    this.quantityOptions = this.quantity.getByRole("option");
    this.addButton = page.getByRole("button", { name: "カートに追加" });
    this.addedNotice = page.getByRole("status").filter({ hasText: "カートに追加しました" });
    this.notFoundHeading = page.getByRole("heading", { name: "商品が見つかりません" });
  }

  async goto(id: number | string): Promise<void> {
    await this.#page.goto(`/items/${id}`);
  }

  // 数量を選んで、カートに追加する（数量を省くと、選んである数量のまま）
  async addToCart(quantity?: number): Promise<void> {
    if (quantity !== undefined) await this.quantity.selectOption(String(quantity));
    await this.addButton.click();
  }
}
