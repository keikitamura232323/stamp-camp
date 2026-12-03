import type { Page } from "@playwright/test";
import { CartPage } from "./cart-page.ts";
import { CartStorage } from "./cart-storage.ts";
import { Header } from "./header.ts";
import { NetworkFaults } from "./network-faults.ts";
import { ProductDetailPage } from "./product-detail-page.ts";
import { ProductListPage } from "./product-list-page.ts";

// 1つのブラウザのページに対する、ページオブジェクトのひとそろい。
// 壊した版のショップ（別のポート）を開くときに、まとめて受け取るために使う。
export class Shop {
  readonly header: Header;
  readonly productListPage: ProductListPage;
  readonly productDetailPage: ProductDetailPage;
  readonly cartPage: CartPage;
  readonly cartStorage: CartStorage;
  readonly networkFaults: NetworkFaults;

  constructor(page: Page) {
    this.header = new Header(page);
    this.productListPage = new ProductListPage(page);
    this.productDetailPage = new ProductDetailPage(page);
    this.cartPage = new CartPage(page);
    this.cartStorage = new CartStorage(page);
    this.networkFaults = new NetworkFaults(page);
  }
}
