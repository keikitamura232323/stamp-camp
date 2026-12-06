import type { Page } from "@playwright/test";

export type ApiOrderItem = { productId: number; quantity: number };

// テストの準備用：APIで注文を作ったり、店側の「発送する」を呼んだりする。
// page.request はブラウザとクッキーを共有するので、画面と同じ「閲覧ごとの識別子」で動く。
// APIのURLと送る形を知っているのは、ここだけにする。
export class ShopApi {
  readonly #page: Page;

  constructor(page: Page) {
    this.#page = page;
  }

  // 注文を作り、注文番号を返す
  async createOrder(items: ApiOrderItem[]): Promise<string> {
    const res = await this.#page.request.post("/api/orders", {
      data: {
        items,
        paymentMethod: "bank",
        shipping: {
          name: "冒険 花子",
          postalCode: "123-4567",
          prefecture: "東京都",
          address: "はじまりの村1-2-3",
          phone: "090-1234-5678",
        },
      },
    });
    if (res.status() !== 201) throw new Error(`注文を作れませんでした（${res.status()}）`);
    const order = (await res.json()) as { id: string };
    return order.id;
  }

  // 店側の「発送する」（受付済み → 発送済み）
  async shipOrder(id: string): Promise<void> {
    const res = await this.#page.request.post(`/api/shop/orders/${id}/ship`);
    if (!res.ok()) throw new Error(`発送にできませんでした（${res.status()}）`);
  }
}
