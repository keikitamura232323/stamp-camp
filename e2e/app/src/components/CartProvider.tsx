import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  addToCart,
  CART_STORAGE_KEY,
  COUPON_STORAGE_KEY,
  parseCart,
  removeLine,
  setLineQuantity,
  type CartLine,
} from "../lib/cart.ts";

type CartContextValue = {
  lines: CartLine[];
  // 適用中のクーポンのコード（なければ null）
  coupon: string | null;
  add: (productId: number, quantity: number, stock: number) => void;
  setQuantity: (index: number, quantity: number) => void;
  remove: (index: number) => void;
  setCoupon: (code: string | null) => void;
  // 注文を確定したあとに、カートとクーポンを空にする
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() =>
    parseCart(localStorage.getItem(CART_STORAGE_KEY)),
  );
  const [coupon, setCoupon] = useState<string | null>(() =>
    lines.length === 0 ? null : localStorage.getItem(COUPON_STORAGE_KEY),
  );

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
  }, [lines]);

  useEffect(() => {
    if (coupon === null) localStorage.removeItem(COUPON_STORAGE_KEY);
    else localStorage.setItem(COUPON_STORAGE_KEY, coupon);
  }, [coupon]);

  const value: CartContextValue = {
    lines,
    coupon,
    add: (productId, quantity, stock) =>
      setLines((current) => addToCart(current, productId, quantity, stock)),
    setQuantity: (index, quantity) =>
      setLines((current) => setLineQuantity(current, index, quantity)),
    remove: (index) => {
      const next = removeLine(lines, index);
      setLines(next);
      // カートが空になったら、クーポンも外す
      if (next.length === 0) setCoupon(null);
    },
    setCoupon,
    clear: () => {
      setLines([]);
      setCoupon(null);
    },
  };

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error("CartProvider の中で使ってください");
  return value;
}
