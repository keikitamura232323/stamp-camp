import type { Page } from "@playwright/test";

// テストの準備用：APIの応答を差し替えて、通信の失敗を起こす。
// APIのURLを知っているのは、ここだけにする。
export class NetworkFaults {
  readonly #page: Page;

  constructor(page: Page) {
    this.#page = page;
  }

  // 商品一覧の取得を失敗させる。返した関数を呼ぶと、元に戻る
  async failProductList(): Promise<() => Promise<void>> {
    return this.#fail("**/api/products*");
  }

  async failCouponApply(): Promise<() => Promise<void>> {
    return this.#fail("**/api/cart/coupon");
  }

  async failOrder(): Promise<() => Promise<void>> {
    return this.#fail("**/api/orders");
  }

  async failCancel(): Promise<() => Promise<void>> {
    return this.#fail("**/api/orders/*/cancel");
  }

  async #fail(url: string): Promise<() => Promise<void>> {
    const handler = (route: Parameters<Parameters<Page["route"]>[1]>[0]) =>
      route.fulfill({ status: 500, body: "error" });
    await this.#page.route(url, handler);
    return () => this.#page.unroute(url, handler);
  }
}
