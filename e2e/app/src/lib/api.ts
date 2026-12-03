// 手元のAPIサーバーとの通信。お店のルール（検索、金額など）はサーバーが決める。

export type CategoryId = "light" | "camp" | "food" | "tool" | "map";

export type Product = {
  id: number;
  name: string;
  category: CategoryId;
  categoryName: string;
  price: number;
  stock: number;
  recommendScore: number;
  registeredAt: string;
  description: string;
};

export type ProductList = { items: Product[]; total: number };

export class NotFoundError extends Error {}

export async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, {
    signal: signal ?? null,
    headers: { accept: "application/json" },
  });
  if (res.status === 404) throw new NotFoundError(path);
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return (await res.json()) as T;
}

export type PaymentMethod = "cod" | "konbini" | "bank";

export type QuoteLine = {
  productId: number;
  name: string;
  price: number;
  quantity: number;
  lineTotal: number;
  stock: number;
};

// 金額の内訳（計算はサーバーが行う）
export type Quote = {
  lines: QuoteLine[];
  subtotal: number;
  coupon: { code: string; description: string; discount: number } | null;
  discount: number;
  discountedSubtotal: number;
  shipping: number;
  paymentFee: number;
  total: number;
  couponRemoved: { code: string; message: string } | null;
};

// サーバーが理由（message）を付けて断ったとき
export class RejectedError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    signal: signal ?? null,
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  // 入力の誤りや、在庫・クーポンの都合で断られたときは、サーバーの理由をそのまま伝える
  if (res.status === 409 || res.status === 422) {
    const data = (await res.json()) as { error?: unknown; message?: unknown };
    if (typeof data.message === "string") {
      throw new RejectedError(res.status, String(data.error), data.message);
    }
  }
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return (await res.json()) as T;
}

export type OrderStatus = "accepted" | "shipped" | "cancelled";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  accepted: "受付済み",
  shipped: "発送済み",
  cancelled: "キャンセル済み",
};

export type Order = {
  id: string;
  orderedAt: string;
  status: OrderStatus;
  payment: PaymentMethod;
  shipping: {
    name: string;
    postalCode: string;
    prefecture: string;
    address: string;
    phone: string;
  };
  amounts: Omit<Quote, "couponRemoved">;
  // キャンセルできるかどうか（サーバーが決める）
  cancellable: boolean;
};

export type OrderSummary = Pick<Order, "id" | "orderedAt" | "status"> & { total: number };
