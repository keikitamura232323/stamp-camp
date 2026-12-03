import { test as base } from "@playwright/test";
import { VARIANT_PORTS, type ShopVariant } from "../playwright.config.ts";
import { Shop } from "./pages/shop.ts";

// E2Eテストは Page Object Model で書く（docs/handoff.md「E2Eテストの書き方」）。
// テストはページオブジェクトを fixture で受け取る。

export type { ShopVariant };

type Fixtures = Shop & {
  // 壊した版のショップを、新しいブラウザコンテキストで開く
  openVariantShop: (variant: ShopVariant) => Promise<Shop>;
};

export const test = base.extend<Fixtures>({
  header: async ({ page }, use) => use(new Shop(page).header),
  productListPage: async ({ page }, use) => use(new Shop(page).productListPage),
  productDetailPage: async ({ page }, use) => use(new Shop(page).productDetailPage),
  cartPage: async ({ page }, use) => use(new Shop(page).cartPage),
  cartStorage: async ({ page }, use) => use(new Shop(page).cartStorage),
  networkFaults: async ({ page }, use) => use(new Shop(page).networkFaults),
  shippingPage: async ({ page }, use) => use(new Shop(page).shippingPage),
  paymentPage: async ({ page }, use) => use(new Shop(page).paymentPage),
  reviewPage: async ({ page }, use) => use(new Shop(page).reviewPage),
  orderCompletePage: async ({ page }, use) => use(new Shop(page).orderCompletePage),
  orderHistoryPage: async ({ page }, use) => use(new Shop(page).orderHistoryPage),
  orderDetailPage: async ({ page }, use) => use(new Shop(page).orderDetailPage),
  shopApi: async ({ page }, use) => use(new Shop(page).shopApi),
  openVariantShop: async ({ browser }, use) => {
    const contexts: Awaited<ReturnType<typeof browser.newContext>>[] = [];
    await use(async (variant) => {
      const context = await browser.newContext({
        baseURL: `http://127.0.0.1:${VARIANT_PORTS[variant]}`,
      });
      contexts.push(context);
      return new Shop(await context.newPage());
    });
    for (const context of contexts) await context.close();
  },
});

export { expect } from "@playwright/test";
