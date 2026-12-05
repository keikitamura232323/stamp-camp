import { test as base } from "@playwright/test";
import { CartPage } from "./pages/cart-page.ts";
import { Header } from "./pages/header.ts";
import { ProductDetailPage } from "./pages/product-detail-page.ts";
import { ProductListPage } from "./pages/product-list-page.ts";

// テストは、ページオブジェクトを fixture で受け取る。
// 例：test("...", async ({ productDetailPage, header }) => { ... })

type Fixtures = {
  header: Header;
  productListPage: ProductListPage;
  productDetailPage: ProductDetailPage;
  cartPage: CartPage;
};

export const test = base.extend<Fixtures>({
  header: async ({ page }, use) => use(new Header(page)),
  productListPage: async ({ page }, use) => use(new ProductListPage(page)),
  productDetailPage: async ({ page }, use) => use(new ProductDetailPage(page)),
  cartPage: async ({ page }, use) => use(new CartPage(page)),
});

export { expect } from "@playwright/test";
