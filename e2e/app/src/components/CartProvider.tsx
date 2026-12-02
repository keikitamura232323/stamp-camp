import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { addToCart, CART_STORAGE_KEY, parseCart, type CartLine } from "../lib/cart.ts";

type CartContextValue = {
  lines: CartLine[];
  add: (productId: number, quantity: number, stock: number) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() =>
    parseCart(localStorage.getItem(CART_STORAGE_KEY)),
  );

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
  }, [lines]);

  const add = (productId: number, quantity: number, stock: number) =>
    setLines((current) => addToCart(current, productId, quantity, stock));

  return <CartContext value={{ lines, add }}>{children}</CartContext>;
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error("CartProvider の中で使ってください");
  return value;
}
