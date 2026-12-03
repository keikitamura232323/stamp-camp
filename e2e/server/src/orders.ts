import { z } from "zod";
import { SAMPLE_ORDERS } from "./data/sample-orders.ts";
import { quote, type Quote } from "./pricing.ts";
import {
  normalizeShipping,
  validateShipping,
  type ShippingErrors,
  type ShippingInput,
} from "./shared/checkout-rules.ts";
import type { Variant } from "./variant.ts";

// 注文（docs/prep/01 の「購入フォーム」「注文履歴とキャンセル」）。
// 注文は閲覧ごとの識別子（ブラウザ）ごとに分けて持つ。

export type OrderStatus = "accepted" | "shipped" | "cancelled";

export type Order = {
  // 注文番号。識別子ごとに SC-0001 から振る（サンプル注文が SC-0001 と SC-0002）
  id: string;
  orderedAt: string;
  status: OrderStatus;
  payment: "cod" | "konbini" | "bank";
  shipping: ShippingInput;
  amounts: Omit<Quote, "couponRemoved">;
};

export type OrderBook = {
  orders: Order[];
  nextNumber: number;
};

const CartItemSchema = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(10),
});

export const OrderRequestSchema = z.object({
  items: z.array(CartItemSchema).min(1).max(50),
  couponCode: z.string().max(50).optional(),
  paymentMethod: z.enum(["cod", "konbini", "bank"]),
  shipping: z.object({
    name: z.string().max(200),
    postalCode: z.string().max(200),
    prefecture: z.string().max(200),
    address: z.string().max(200),
    phone: z.string().max(200),
  }),
});

export type OrderRequest = z.infer<typeof OrderRequestSchema>;

export type CreateOrderResult =
  | { ok: true; order: Order }
  | { ok: false; error: "invalid_shipping"; fields: ShippingErrors }
  | { ok: false; error: "coupon_invalid"; message: string }
  | { ok: false; error: "out_of_stock" };

function orderNumber(n: number): string {
  return `SC-${String(n).padStart(4, "0")}`;
}

// 日本時間の ISO 8601（例：2026-12-03T21:05:00+09:00）
export function japanTime(date: Date): string {
  const jst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return `${jst.toISOString().slice(0, 19)}+09:00`;
}

function withoutCouponRemoved(q: Quote): Order["amounts"] {
  const amounts: Partial<Quote> = { ...q };
  delete amounts.couponRemoved;
  return amounts as Order["amounts"];
}

// 初めて来たブラウザに入れておく、発送済みのサンプル注文
export function newOrderBook(): OrderBook {
  const orders = SAMPLE_ORDERS.map((sample, i): Order => {
    const amounts = withoutCouponRemoved(
      quote({ items: [...sample.items], paymentMethod: sample.payment }, "normal"),
    );
    return {
      id: orderNumber(i + 1),
      orderedAt: sample.orderedAt,
      status: "shipped",
      payment: sample.payment,
      shipping: { ...sample.shipping },
      amounts,
    };
  });
  return { orders, nextNumber: orders.length + 1 };
}

// 注文を作る。入力チェック → クーポン → 在庫の順に確かめ、通ったら在庫を減らす。
export function createOrder(
  book: OrderBook,
  stock: Map<number, number>,
  request: OrderRequest,
  variant: Variant,
  now: Date,
): CreateOrderResult {
  const fields = validateShipping(request.shipping, {
    allowSixDigitPostalCode: variant === "checkout-01",
  });
  if (Object.keys(fields).length > 0) return { ok: false, error: "invalid_shipping", fields };

  const priced = quote(request, variant);
  if (priced.couponRemoved) {
    return { ok: false, error: "coupon_invalid", message: priced.couponRemoved.message };
  }
  const amounts = withoutCouponRemoved(priced);

  // 同じ商品の行が2つあることもあるので（画面の壊した版 cart-01）、商品ごとに合計して確かめる
  const wanted = new Map<number, number>();
  for (const item of request.items) {
    wanted.set(item.productId, (wanted.get(item.productId) ?? 0) + item.quantity);
  }
  for (const [productId, quantity] of wanted) {
    if ((stock.get(productId) ?? 0) < quantity) return { ok: false, error: "out_of_stock" };
  }
  for (const [productId, quantity] of wanted) {
    stock.set(productId, (stock.get(productId) ?? 0) - quantity);
  }

  const order: Order = {
    id: orderNumber(book.nextNumber),
    orderedAt: japanTime(now),
    status: "accepted",
    payment: request.paymentMethod,
    shipping: normalizeShipping(request.shipping),
    amounts,
  };
  book.nextNumber += 1;
  book.orders.push(order);
  return { ok: true, order };
}

// キャンセルできるのは「受付済み」だけ
export function isCancellable(order: Order, variant: Variant): boolean {
  // 壊した版 orders-02：発送済みの注文もキャンセルできる（キャンセルボタンが出る）
  if (variant === "orders-02") return order.status !== "cancelled";
  return order.status === "accepted";
}

// 画面に返す形。キャンセルできるかどうかはサーバーが決めて添える
export type OrderView = Order & { cancellable: boolean };

export function toOrderView(order: Order, variant: Variant): OrderView {
  return { ...order, cancellable: isCancellable(order, variant) };
}

export type OrderSummary = Pick<Order, "id" | "orderedAt" | "status"> & { total: number };

// 一覧は新しい順（日時が同じなら、番号の大きい順）
export function listOrders(book: OrderBook): OrderSummary[] {
  return [...book.orders]
    .sort((a, b) => Date.parse(b.orderedAt) - Date.parse(a.orderedAt) || (a.id < b.id ? 1 : -1))
    .map((o) => ({ id: o.id, orderedAt: o.orderedAt, status: o.status, total: o.amounts.total }));
}

export function findOrder(book: OrderBook, id: string): Order | undefined {
  return book.orders.find((o) => o.id === id);
}

export type CancelResult =
  { ok: true; order: Order } | { ok: false; error: "not_found" | "not_cancellable" };

// キャンセルして、在庫を戻す
export function cancelOrder(
  book: OrderBook,
  stock: Map<number, number>,
  id: string,
  variant: Variant,
): CancelResult {
  const order = findOrder(book, id);
  if (!order) return { ok: false, error: "not_found" };
  if (!isCancellable(order, variant)) return { ok: false, error: "not_cancellable" };
  for (const line of order.amounts.lines) {
    stock.set(line.productId, (stock.get(line.productId) ?? 0) + line.quantity);
  }
  order.status = "cancelled";
  return { ok: true, order };
}

export type ShipResult =
  { ok: true; order: Order } | { ok: false; error: "not_found" | "not_shippable" };

// 店側の「発送する」。受付済みの注文だけ、発送済みにする
export function shipOrder(book: OrderBook, id: string): ShipResult {
  const order = findOrder(book, id);
  if (!order) return { ok: false, error: "not_found" };
  if (order.status !== "accepted") return { ok: false, error: "not_shippable" };
  order.status = "shipped";
  return { ok: true, order };
}
