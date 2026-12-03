import { useEffect, useEffectEvent, useState } from "react";
import { postJson, type PaymentMethod, type Quote } from "./api.ts";
import type { CartLine } from "./cart.ts";

export type QuoteState =
  { status: "loading" } | { status: "ok"; data: Quote } | { status: "error" };

// カートの金額をサーバーに計算してもらう。カートやクーポンが変わったら前の通信は取り消し、最新の結果だけを出す。
// 適用中のクーポンが使えなくなっていたら（サーバーが外したら）、onCouponRemoved で知らせる。
export function useQuote(
  lines: readonly CartLine[],
  coupon: string | null,
  onCouponRemoved: (message: string) => void,
  paymentMethod?: PaymentMethod | null,
): { state: QuoteState; last: Quote | null; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; state: QuoteState } | null>(null);
  // 計算し直している間も商品の名前などを出せるよう、最後に受け取った結果を残しておく
  const [last, setLast] = useState<Quote | null>(null);
  const body =
    lines.length === 0
      ? null
      : JSON.stringify({
          items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
          ...(coupon === null ? {} : { couponCode: coupon }),
          ...(paymentMethod ? { paymentMethod } : {}),
        });
  const key = body === null ? null : `${attempt}:${body}`;
  const couponRemoved = useEffectEvent(onCouponRemoved);

  useEffect(() => {
    if (body === null) return;
    const controller = new AbortController();
    const requestKey = `${attempt}:${body}`;
    postJson<Quote>("/api/cart/quote", JSON.parse(body), controller.signal).then(
      (data) => {
        setResult({ key: requestKey, state: { status: "ok", data } });
        setLast(data);
        if (data.couponRemoved) couponRemoved(data.couponRemoved.message);
      },
      () => {
        if (controller.signal.aborted) return;
        setResult({ key: requestKey, state: { status: "error" } });
      },
    );
    return () => controller.abort();
  }, [body, attempt]);

  const state: QuoteState =
    result !== null && result.key === key ? result.state : { status: "loading" };
  return { state, last, retry: () => setAttempt((n) => n + 1) };
}
