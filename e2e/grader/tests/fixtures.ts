import { test as base } from "@playwright/test";
import { SCREEN_VARIANT_PORTS, SERVER_VARIANT_PORTS } from "../playwright.config.ts";
import { Shop } from "./pages/shop.ts";

// E2Eテストは Page Object Model で書く（docs/handoff.md「E2Eテストの書き方」）。
// テストはページオブジェクトを fixture で受け取る。

export type ShopVariant = keyof typeof SCREEN_VARIANT_PORTS | keyof typeof SERVER_VARIANT_PORTS;

const PORTS: Record<ShopVariant, number> = { ...SCREEN_VARIANT_PORTS, ...SERVER_VARIANT_PORTS };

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
  openVariantShop: async ({ browser }, use) => {
    const contexts: Awaited<ReturnType<typeof browser.newContext>>[] = [];
    await use(async (variant) => {
      const context = await browser.newContext({
        baseURL: `http://127.0.0.1:${PORTS[variant]}`,
      });
      contexts.push(context);
      return new Shop(await context.newPage());
    });
    for (const context of contexts) await context.close();
  },
});

export { expect } from "@playwright/test";
