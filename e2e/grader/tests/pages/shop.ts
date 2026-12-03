import type { Page } from "@playwright/test";
import { CartPage } from "./cart-page.ts";
import { CartStorage } from "./cart-storage.ts";
import { Header } from "./header.ts";
import { NetworkFaults } from "./network-faults.ts";
import { OrderCompletePage } from "./order-complete-page.ts";
import { OrderDetailPage } from "./order-detail-page.ts";
import { OrderHistoryPage } from "./order-history-page.ts";
import { PaymentPage } from "./payment-page.ts";
import { ProductDetailPage } from "./product-detail-page.ts";
import { ProductListPage } from "./product-list-page.ts";
import { ReviewPage } from "./review-page.ts";
import { ShippingPage } from "./shipping-page.ts";
import { ShopApi } from "./shop-api.ts";

// 1つのブラウザのページに対する、ページオブジェクトのひとそろい。
// 壊した版のショップ（別のポート）を開くときに、まとめて受け取るために使う。
export class Shop {
  readonly header: Header;
  readonly productListPage: ProductListPage;
  readonly productDetailPage: ProductDetailPage;
  readonly cartPage: CartPage;
  readonly cartStorage: CartStorage;
  readonly networkFaults: NetworkFaults;
  readonly shippingPage: ShippingPage;
  readonly paymentPage: PaymentPage;
  readonly reviewPage: ReviewPage;
  readonly orderCompletePage: OrderCompletePage;
  readonly orderHistoryPage: OrderHistoryPage;
  readonly orderDetailPage: OrderDetailPage;
  readonly shopApi: ShopApi;

  constructor(page: Page) {
    this.header = new Header(page);
    this.productListPage = new ProductListPage(page);
    this.productDetailPage = new ProductDetailPage(page);
    this.cartPage = new CartPage(page);
    this.cartStorage = new CartStorage(page);
    this.networkFaults = new NetworkFaults(page);
    this.shippingPage = new ShippingPage(page);
    this.paymentPage = new PaymentPage(page);
    this.reviewPage = new ReviewPage(page);
    this.orderCompletePage = new OrderCompletePage(page);
    this.orderHistoryPage = new OrderHistoryPage(page);
    this.orderDetailPage = new OrderDetailPage(page);
    this.shopApi = new ShopApi(page);
  }
}
