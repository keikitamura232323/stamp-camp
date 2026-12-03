import { describe, expect, it } from "vitest";
import { PRODUCTS } from "./data/products.ts";
import {
  cancelOrder,
  createOrder,
  findOrder,
  isCancellable,
  japanTime,
  listOrders,
  newOrderBook,
  shipOrder,
  toOrderView,
  type Order,
  type OrderRequest,
} from "./orders.ts";
import { SERVER_VARIANTS, type Variant } from "./variant.ts";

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

describe("注文の一覧・キャンセル・発送", () => {
  function placed() {
    const book = newOrderBook();
    const stock = freshStock();
    const result = createOrder(book, stock, request(), "normal", now);
    if (!result.ok) throw new Error("注文を作れませんでした");
    return { book, stock, order: result.order };
  }

  it("一覧は新しい順", () => {
    const { book } = placed();
    expect(listOrders(book).map((o) => [o.id, o.status, o.total])).toEqual([
      ["SC-0003", "accepted", 13130],
      ["SC-0002", "shipped", 13130],
      ["SC-0001", "shipped", 3980],
    ]);
  });

  it("受付済みはキャンセルでき、在庫が戻る", () => {
    const { book, stock } = placed();
    expect(stock.get(8)).toBe(2);
    const result = cancelOrder(book, stock, "SC-0003", "normal");
    expect(result.ok && result.order.status).toBe("cancelled");
    expect(stock.get(8)).toBe(3);
  });

  it("発送済みとキャンセル済みはキャンセルできない", () => {
    const { book, stock } = placed();
    expect(cancelOrder(book, stock, "SC-0001", "normal")).toEqual({
      ok: false,
      error: "not_cancellable",
    });
    cancelOrder(book, stock, "SC-0003", "normal");
    expect(cancelOrder(book, stock, "SC-0003", "normal")).toEqual({
      ok: false,
      error: "not_cancellable",
    });
    expect(stock.get(8)).toBe(3); // 二重に戻さない
  });

  it("ない注文は not_found", () => {
    const { book, stock } = placed();
    expect(cancelOrder(book, stock, "SC-9999", "normal")).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  it("発送できるのは受付済みだけ", () => {
    const { book } = placed();
    expect(shipOrder(book, "SC-0003").ok).toBe(true);
    expect(findOrder(book, "SC-0003")?.status).toBe("shipped");
    expect(shipOrder(book, "SC-0003")).toEqual({ ok: false, error: "not_shippable" });
  });

  it("キャンセルできるかどうかを添える", () => {
    const { book } = placed();
    const view = (id: string, variant: Variant) =>
      toOrderView(findOrder(book, id) as Order, variant).cancellable;
    expect(view("SC-0003", "normal")).toBe(true);
    expect(view("SC-0001", "normal")).toBe(false);
  });

  it("orders-02：発送済みもキャンセルできる（キャンセル済みはできない）", () => {
    const { book, stock } = placed();
    expect(toOrderView(findOrder(book, "SC-0001") as Order, "orders-02").cancellable).toBe(true);
    expect(cancelOrder(book, stock, "SC-0001", "orders-02").ok).toBe(true);
    expect(cancelOrder(book, stock, "SC-0001", "orders-02").ok).toBe(false);
  });

  it("orders-02 以外の版は、キャンセルの可否を変えない", () => {
    const { book } = placed();
    for (const variant of SERVER_VARIANTS.filter((v) => v !== "orders-02")) {
      for (const order of book.orders) {
        expect(isCancellable(order, variant)).toBe(isCancellable(order, "normal"));
      }
    }
  });
});
