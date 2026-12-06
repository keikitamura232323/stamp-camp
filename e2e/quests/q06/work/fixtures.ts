import { test as base } from "@playwright/test";
import { NetworkFaults } from "./pages/network-faults.ts";
import { ProductListPage } from "./pages/product-list-page.ts";

// テストは、ページオブジェクトを fixture で受け取る。
// 例：test("...", async ({ productListPage, networkFaults }) => { ... })

type Fixtures = {
  productListPage: ProductListPage;
  // テストの準備用：APIの応答を差し替えて、通信の失敗を起こす
  networkFaults: NetworkFaults;
};

export const test = base.extend<Fixtures>({
  productListPage: async ({ page }, use) => use(new ProductListPage(page)),
  networkFaults: async ({ page }, use) => use(new NetworkFaults(page)),
});

export { expect } from "@playwright/test";
