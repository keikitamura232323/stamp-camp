import { z } from "zod";
import { PRODUCTS, type Product } from "./data/products.ts";
import type { PaymentMethod } from "./data/sample-orders.ts";
import type { Variant } from "./variant.ts";

// クーポンと金額（docs/prep/01 の「クーポンと金額」）。お店のルールなので、サーバーが決める。

export const FREE_SHIPPING_THRESHOLD = 5000;
export const SHIPPING_FEE = 500;
export const COD_FEE = 330;

type Coupon = {
  code: string;
  description: string;
  // 小計が条件を満たさないときは、使えない理由を返す
  minSubtotal?: number;
  discount: (subtotal: number, variant: Variant) => number;
  expired?: true;
};

const COUPONS: readonly Coupon[] = [
  {
    code: "WELCOME10",
    description: "小計の10%引き",
    discount: (subtotal, variant) =>
      // 壊した版 price-01：1円未満を四捨五入する（正しくは切り捨て）
      variant === "price-01" ? Math.round(subtotal * 0.1) : Math.floor(subtotal * 0.1),
  },
  {
    code: "CAMP500",
    description: "500円引き",
    minSubtotal: 3000,
    discount: () => 500,
  },
  {
    // ずっと昔に期限が切れたクーポン。判定を日時に頼らない（Playwright はサーバーの時計を動かせないため）。
    // 割引の中身は、期限切れを通してしまう壊した版（price-04）でだけ使う。
    code: "OLDMAP",
    description: "300円引き",
    discount: () => 300,
    expired: true,
  },
];

export const MESSAGES = {
  notFound: "クーポンが見つかりません",
  expired: "このクーポンは有効期限が切れています",
  belowMinimum: (min: number) => `このクーポンは小計${min.toLocaleString("ja-JP")}円以上で使えます`,
  removed: (code: string, min: number) =>
    `小計が${min.toLocaleString("ja-JP")}円未満になったため、クーポン「${code}」を外しました`,
} as const;

const CartItemSchema = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(10),
});

// 金額を計算する条件。カートは画面の localStorage にあるので、毎回まるごと送ってもらう。
export const QuoteRequestSchema = z.object({
  items: z.array(CartItemSchema).min(1).max(50),
  couponCode: z.string().max(50).optional(),
  paymentMethod: z.enum(["cod", "konbini", "bank"]).optional(),
});

export const CouponRequestSchema = z.object({
  items: z.array(CartItemSchema).min(1).max(50),
  code: z.string().max(50),
});

export type QuoteRequest = z.infer<typeof QuoteRequestSchema>;

export type QuoteLine = {
  productId: number;
  name: string;
  price: number;
  quantity: number;
  lineTotal: number;
};

export type Quote = {
  lines: QuoteLine[];
  subtotal: number;
  coupon: { code: string; description: string; discount: number } | null;
  discount: number;
  discountedSubtotal: number;
  shipping: number;
  paymentFee: number;
  total: number;
  // 送られてきたクーポンが使えなくなっていたら外し、その理由を返す
  couponRemoved: { code: string; message: string } | null;
};

export type CouponCheck =
  { ok: true; coupon: Coupon } | { ok: false; message: string; coupon?: Coupon };

export class UnknownProductError extends Error {}

// 入力の前後の空白は取り除き、大文字小文字は区別しない
export function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

export function checkCoupon(code: string, subtotal: number, variant: Variant): CouponCheck {
  const coupon = COUPONS.find((c) => c.code === normalizeCode(code));
  if (!coupon) return { ok: false, message: MESSAGES.notFound };
  // 壊した版 price-04：期限切れのクーポンが通る
  if (coupon.expired && variant !== "price-04") {
    return { ok: false, message: MESSAGES.expired, coupon };
  }
  if (coupon.minSubtotal !== undefined && subtotal < coupon.minSubtotal) {
    return { ok: false, message: MESSAGES.belowMinimum(coupon.minSubtotal), coupon };
  }
  return { ok: true, coupon };
}

function findProduct(id: number): Product {
  const product = PRODUCTS.find((p) => p.id === id);
  if (!product) throw new UnknownProductError(String(id));
  return product;
}

export function subtotalOf(items: QuoteRequest["items"]): number {
  return items.reduce((sum, item) => sum + findProduct(item.productId).price * item.quantity, 0);
}

// 計算の順番：小計 → 割引（切り捨て） → 割引後小計（0円未満にしない） → 送料 → 支払い手数料 → 合計
export function quote(request: QuoteRequest, variant: Variant): Quote {
  // 同じ商品の行が2つあっても（画面の壊した版 cart-01）、行ごとにそのまま計算する
  const lines = request.items.map((item) => {
    const product = findProduct(item.productId);
    return {
      productId: product.id,
      name: product.name,
      price: product.price,
      quantity: item.quantity,
      lineTotal: product.price * item.quantity,
    };
  });
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);

  let coupon: Quote["coupon"] = null;
  let couponRemoved: Quote["couponRemoved"] = null;
  if (request.couponCode !== undefined && request.couponCode.trim() !== "") {
    const check = checkCoupon(request.couponCode, subtotal, variant);
    if (check.ok) {
      const discount = Math.min(check.coupon.discount(subtotal, variant), subtotal);
      coupon = { code: check.coupon.code, description: check.coupon.description, discount };
    } else {
      const min = check.coupon?.minSubtotal;
      couponRemoved = {
        code: check.coupon?.code ?? normalizeCode(request.couponCode),
        message:
          min !== undefined && check.coupon !== undefined
            ? MESSAGES.removed(check.coupon.code, min)
            : check.message,
      };
    }
  }

  const discount = coupon?.discount ?? 0;
  const discountedSubtotal = Math.max(subtotal - discount, 0);
  // 壊した版 price-02：送料無料が「5,000円を超えたら」になる（正しくは5,000円以上）
  const free =
    variant === "price-02"
      ? discountedSubtotal > FREE_SHIPPING_THRESHOLD
      : discountedSubtotal >= FREE_SHIPPING_THRESHOLD;
  const shipping = free ? 0 : SHIPPING_FEE;
  const paymentFee = request.paymentMethod === "cod" ? COD_FEE : 0;

  return {
    lines,
    subtotal,
    coupon,
    discount,
    discountedSubtotal,
    shipping,
    paymentFee,
    // 壊した版 checkout-03：代金引換の手数料を、合計に入れない（手数料の行には出る）
    total: discountedSubtotal + shipping + (variant === "checkout-03" ? 0 : paymentFee),
    couponRemoved,
  };
}

export type { PaymentMethod };
