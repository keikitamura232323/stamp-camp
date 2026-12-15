import { test as base } from "@playwright/test";
import { ProductListPage } from "./pages/product-list-page.ts";
import { ProductDetailPage } from "./pages/product-detail-page.ts";

// テストは、ページオブジェクトを fixture で受け取る。
// 例：test("...", async ({ productListPage }) => { ... })

type Fixtures = {
  productListPage: ProductListPage;
  productDetailPage: ProductDetailPage;
};

export const test = base.extend<Fixtures>({
  productListPage: async ({ page }, use) => use(new ProductListPage(page)),
  productDetailPage: async ({ page }, use) => use(new ProductDetailPage(page)),
});

export { expect } from "@playwright/test";
