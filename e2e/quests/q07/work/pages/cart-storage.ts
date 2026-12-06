import type { Page } from "@playwright/test";

export type StoredCartLine = { productId: number; quantity: number };

// テストの準備用：ブラウザの localStorage にあるカートを、画面を通さずに読み書きする。
// 保存のキーを知っているのは、ここだけにする。
const CART_KEY = "stamp-camp-cart";

export class CartStorage {
  readonly #page: Page;

  constructor(page: Page) {
    this.#page = page;
  }

  // ショップのページを開いてからでないと、localStorage を書けない
  async seed(lines: StoredCartLine[]): Promise<void> {
    await this.#page.goto("/");
    await this.#page.evaluate(([key, value]) => localStorage.setItem(key, value), [
      CART_KEY,
      JSON.stringify(lines),
    ] as const);
  }

  async read(): Promise<StoredCartLine[]> {
    const raw = await this.#page.evaluate((key) => localStorage.getItem(key), CART_KEY);
    return JSON.parse(raw ?? "[]") as StoredCartLine[];
  }
}
