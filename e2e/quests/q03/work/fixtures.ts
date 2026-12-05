import { test as base } from "@playwright/test";
import { CartPage } from "./pages/cart-page.ts";
import { CartStorage } from "./pages/cart-storage.ts";

// テストは、ページオブジェクトを fixture で受け取る。
// 例：test("...", async ({ cartStorage, cartPage }) => { ... })

type Fixtures = {
  cartPage: CartPage;
  // テストの準備用：画面を通さずに、カートの中身を入れる
  cartStorage: CartStorage;
};

export const test = base.extend<Fixtures>({
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  cartStorage: async ({ page }, use) => use(new CartStorage(page)),
});

export { expect } from "@playwright/test";
