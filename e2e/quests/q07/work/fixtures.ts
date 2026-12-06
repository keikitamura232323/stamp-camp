import { test as base } from "@playwright/test";
import { CartPage } from "./pages/cart-page.ts";
import { CartStorage } from "./pages/cart-storage.ts";
import { Header } from "./pages/header.ts";

// テストは、ページオブジェクトを fixture で受け取る。
// 例：test("...", async ({ cartStorage, cartPage, header }) => { ... })
// 購入フォームの各画面（お届け先・支払い方法・確認・注文完了）は、
// cartPage.proceedToCheckout() から、画面を移る操作の戻り値として受け取る。

type Fixtures = {
  header: Header;
  cartPage: CartPage;
  // テストの準備用：画面を通さずに、カートの中身を入れる
  cartStorage: CartStorage;
};

export const test = base.extend<Fixtures>({
  header: async ({ page }, use) => use(new Header(page)),
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  cartStorage: async ({ page }, use) => use(new CartStorage(page)),
});

export { expect } from "@playwright/test";
