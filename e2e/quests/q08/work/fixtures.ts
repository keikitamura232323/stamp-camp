import { test as base } from "@playwright/test";
import { OrderDetailPage } from "./pages/order-detail-page.ts";
import { OrderHistoryPage } from "./pages/order-history-page.ts";

// テストは、ページオブジェクトを fixture で受け取る。
// 例：test("...", async ({ orderHistoryPage, orderDetailPage }) => { ... })
// テストの準備（APIで注文を作る、発送済みにする）のオブジェクトは、まだありません。

type Fixtures = {
  orderHistoryPage: OrderHistoryPage;
  orderDetailPage: OrderDetailPage;
};

export const test = base.extend<Fixtures>({
  orderHistoryPage: async ({ page }, use) => use(new OrderHistoryPage(page)),
  orderDetailPage: async ({ page }, use) => use(new OrderDetailPage(page)),
});

export { expect } from "@playwright/test";
