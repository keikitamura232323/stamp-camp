import type { Locator, Page } from "@playwright/test";
import { LoadError } from "./load-error.ts";
import { ProductDetailPage } from "./product-detail-page.ts";

export type Sort = "recommended" | "price_asc" | "price_desc" | "newest";

// 商品一覧（トップ、/）
export class ProductListPage {
  readonly #page: Page;
  readonly heading: Locator;
  readonly searchBox: Locator;
  readonly minPrice: Locator;
  readonly maxPrice: Locator;
  readonly inStockOnly: Locator;
  readonly sort: Locator;
  readonly resultCount: Locator;
  readonly cards: Locator;
  readonly prices: Locator;
  readonly emptyMessage: Locator;
  // 価格帯が矛盾しているときの表示
  readonly priceRangeError: Locator;
  readonly loading: Locator;
  readonly loadError: LoadError;

  constructor(page: Page) {
    this.#page = page;
    this.heading = page.getByRole("heading", { name: "商品一覧" });
    this.searchBox = page.getByLabel("商品名で探す");
    this.minPrice = page.getByLabel("下限");
    this.maxPrice = page.getByLabel("上限");
    this.inStockOnly = page.getByLabel("在庫ありのみ");
    this.sort = page.getByLabel("並び替え");
    this.resultCount = page.getByTestId("result-count");
    this.cards = page.getByTestId("product-card");
    this.prices = page.getByTestId("product-price");
    this.emptyMessage = page.getByText("条件に合う品が見つかりません");
    this.priceRangeError = page.getByRole("alert").filter({ hasText: "価格の" });
    this.loading = page.getByRole("status").filter({ hasText: "読み込み中" });
    this.loadError = new LoadError(page);
  }

  // query は「?category=light」のようなURLのクエリ（条件をURLから開くとき）
  async goto(query = ""): Promise<void> {
    await this.#page.goto(`/${query}`);
  }

  category(name: string): Locator {
    return this.#page.getByRole("checkbox", { name });
  }

  card(name: string): Locator {
    return this.cards.filter({ hasText: name });
  }

  async search(text: string): Promise<void> {
    await this.searchBox.fill(text);
  }

  async setPriceRange(min: number, max: number): Promise<void> {
    await this.minPrice.fill(String(min));
    await this.maxPrice.fill(String(max));
  }

  async openProduct(name: string): Promise<ProductDetailPage> {
    await this.cards.getByRole("link", { name }).click();
    return new ProductDetailPage(this.#page);
  }
}
