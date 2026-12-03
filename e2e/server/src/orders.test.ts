import { describe, expect, it } from "vitest";
import { PRODUCTS } from "./data/products.ts";
import { createOrder, japanTime, newOrderBook, type OrderRequest } from "./orders.ts";

const shipping = {
  name: " 冒険 花子 ",
  postalCode: "123-4567",
  prefecture: "東京都",
  address: "はじまりの村1-2-3",
  phone: "090-1234-5678",
};

const freshStock = () => new Map(PRODUCTS.map((p) => [p.id, p.stock]));
const now = new Date("2026-12-03T12:00:00Z");

const request = (patch: Partial<OrderRequest> = {}): OrderRequest => ({
  items: [{ productId: 8, quantity: 1 }],
  paymentMethod: "cod",
  shipping,
  ...patch,
});

describe("サンプル注文", () => {
  it("発送済みの2件から始まる（合計 3,980円 と 13,130円）", () => {
    const book = newOrderBook();
    expect(book.orders.map((o) => [o.id, o.status, o.amounts.total])).toEqual([
      ["SC-0001", "shipped", 3980],
      ["SC-0002", "shipped", 13130],
    ]);
    expect(book.nextNumber).toBe(3);
  });
});

describe("注文を作る", () => {
  it("受付済みの注文を作り、在庫を減らし、番号を進める", () => {
    const book = newOrderBook();
    const stock = freshStock();
    const result = createOrder(book, stock, request(), "normal", now);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.order).toMatchObject({
      id: "SC-0003",
      status: "accepted",
      orderedAt: "2026-12-03T21:00:00+09:00",
      payment: "cod",
      shipping: { name: "冒険 花子" },
      amounts: { subtotal: 12800, shipping: 0, paymentFee: 330, total: 13130 },
    });
    expect(stock.get(8)).toBe(2);
    expect(book.orders).toHaveLength(3);
    expect(book.nextNumber).toBe(4);
  });

  it("お届け先に誤りがあれば、欄ごとの理由を返し、在庫は減らさない", () => {
    const stock = freshStock();
    const result = createOrder(
      newOrderBook(),
      stock,
      request({ shipping: { ...shipping, postalCode: "123-456" } }),
      "normal",
      now,
    );
    expect(result).toEqual({
      ok: false,
      error: "invalid_shipping",
      fields: { postalCode: "郵便番号は7桁の数字で入力してください（例：123-4567）" },
    });
    expect(stock.get(8)).toBe(3);
  });

  it("使えないクーポンなら断る", () => {
    const result = createOrder(
      newOrderBook(),
      freshStock(),
      request({ items: [{ productId: 2, quantity: 1 }], couponCode: "CAMP500" }),
      "normal",
      now,
    );
    expect(result).toEqual({
      ok: false,
      error: "coupon_invalid",
      message: "小計が3,000円未満になったため、クーポン「CAMP500」を外しました",
    });
  });

  it("在庫が足りなければ断る（同じ商品の行が2つあれば合計で数える）", () => {
    const stock = freshStock();
    const result = createOrder(
      newOrderBook(),
      stock,
      request({
        items: [
          { productId: 8, quantity: 2 },
          { productId: 8, quantity: 2 },
        ],
      }),
      "normal",
      now,
    );
    expect(result).toEqual({ ok: false, error: "out_of_stock" });
    expect(stock.get(8)).toBe(3);
  });

  it("checkout-01：サーバーも6桁の郵便番号を通す", () => {
    const r = request({ shipping: { ...shipping, postalCode: "123-456" } });
    expect(createOrder(newOrderBook(), freshStock(), r, "checkout-01", now).ok).toBe(true);
  });

  it("checkout-03：代金引換の手数料が合計に入らない", () => {
    const r = request({ items: [{ productId: 4, quantity: 1 }] });
    const normal = createOrder(newOrderBook(), freshStock(), r, "normal", now);
    const broken = createOrder(newOrderBook(), freshStock(), r, "checkout-03", now);
    expect(normal.ok && normal.order.amounts).toMatchObject({ paymentFee: 330, total: 2815 });
    expect(broken.ok && broken.order.amounts).toMatchObject({ paymentFee: 330, total: 2485 });
  });

  it("checkout-03：代金引換でなければ、正常版と同じ", () => {
    const r = request({ paymentMethod: "bank" });
    const normal = createOrder(newOrderBook(), freshStock(), r, "normal", now);
    const broken = createOrder(newOrderBook(), freshStock(), r, "checkout-03", now);
    expect(broken).toEqual(normal);
  });
});

it("日本時間で記録する", () => {
  expect(japanTime(new Date("2026-12-31T15:30:00Z"))).toBe("2027-01-01T00:30:00+09:00");
});
