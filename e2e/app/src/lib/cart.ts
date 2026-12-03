import { maxQuantity } from "./format.ts";

// カートはブラウザの localStorage に置く（再読み込みしても残る）。
export type CartLine = { productId: number; quantity: number };

export const CART_STORAGE_KEY = "stamp-camp-cart";
// 適用中のクーポンのコード。購入の確認画面でも使うので、カートと同じく保存しておく。
export const COUPON_STORAGE_KEY = "stamp-camp-coupon";

// 同じ商品を追加すると、行は増やさず数量を足す。上限は在庫数と10の小さい方。
export function addToCart(
  lines: readonly CartLine[],
  productId: number,
  quantity: number,
  stock: number,
): CartLine[] {
  const limit = maxQuantity(stock);
  if (__SCREEN_VARIANT__ === "cart-01") {
    // 壊した版：同じ商品でも、数量を足さずに行を増やす
    return [...lines, { productId, quantity: Math.min(quantity, limit) }];
  }
  const existing = lines.find((l) => l.productId === productId);
  if (!existing) return [...lines, { productId, quantity: Math.min(quantity, limit) }];
  return lines.map((l) =>
    l.productId === productId ? { ...l, quantity: Math.min(l.quantity + quantity, limit) } : l,
  );
}

// 行は位置で指す（壊した版 cart-01 では、同じ商品の行が2つできるため）
export function setLineQuantity(
  lines: readonly CartLine[],
  index: number,
  quantity: number,
): CartLine[] {
  return lines.map((l, i) => (i === index ? { ...l, quantity } : l));
}

export function removeLine(lines: readonly CartLine[], index: number): CartLine[] {
  return lines.filter((_, i) => i !== index);
}

// ヘッダーのバッジは合計数量（商品の種類数ではない）
export function totalQuantity(lines: readonly CartLine[]): number {
  if (__SCREEN_VARIANT__ === "cart-02") return lines.length; // 壊した版：種類数（行の数）を数える
  return lines.reduce((sum, l) => sum + l.quantity, 0);
}

export function parseCart(raw: string | null): CartLine[] {
  if (raw === null) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter(
      (l): l is CartLine =>
        typeof l === "object" &&
        l !== null &&
        Number.isInteger((l as CartLine).productId) &&
        Number.isInteger((l as CartLine).quantity) &&
        (l as CartLine).quantity > 0,
    );
  } catch {
    return [];
  }
}
