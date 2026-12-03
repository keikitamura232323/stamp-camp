import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { PaymentMethodId, ShippingInput } from "../../../server/src/shared/checkout-rules.ts";

// 購入フォームで入力した内容。ステップを行き来しても、再読み込みしても残るよう、sessionStorage に置く
// （タブを閉じれば消える）。
export type CheckoutState = {
  shipping: ShippingInput | null;
  payment: PaymentMethodId | null;
};

export const CHECKOUT_STORAGE_KEY = "stamp-camp-checkout";

const EMPTY: CheckoutState = { shipping: null, payment: null };

function load(): CheckoutState {
  try {
    const value = JSON.parse(sessionStorage.getItem(CHECKOUT_STORAGE_KEY) ?? "null") as unknown;
    if (typeof value !== "object" || value === null) return EMPTY;
    return { ...EMPTY, ...(value as Partial<CheckoutState>) };
  } catch {
    return EMPTY;
  }
}

type CheckoutContextValue = CheckoutState & {
  setShipping: (shipping: ShippingInput) => void;
  setPayment: (payment: PaymentMethodId) => void;
  reset: () => void;
};

const CheckoutContext = createContext<CheckoutContextValue | null>(null);

export function CheckoutProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CheckoutState>(load);

  useEffect(() => {
    sessionStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const value: CheckoutContextValue = {
    ...state,
    setShipping: (shipping) => setState((s) => ({ ...s, shipping })),
    setPayment: (payment) => setState((s) => ({ ...s, payment })),
    reset: () => setState(EMPTY),
  };
  return <CheckoutContext value={value}>{children}</CheckoutContext>;
}

export function useCheckout(): CheckoutContextValue {
  const value = useContext(CheckoutContext);
  if (!value) throw new Error("CheckoutProvider の中で使ってください");
  return value;
}
