import { useState } from "react";
import { Link, Navigate } from "react-router";
import { PAYMENT_METHODS } from "../../../server/src/shared/checkout-rules.ts";
import { useCart } from "../components/CartProvider.tsx";
import { useCheckout } from "../components/CheckoutProvider.tsx";
import { CheckoutSteps } from "../components/CheckoutSteps.tsx";
import { LoadError } from "../components/LoadError.tsx";
import { postJson, RejectedError, type Order, type Quote } from "../lib/api.ts";
import { yen } from "../lib/format.ts";
import { useQuote } from "../lib/useQuote.ts";

export function CheckoutReviewPage() {
  const { lines, coupon, setCoupon, clear } = useCart();
  const checkout = useCheckout();
  const [removedMessage, setRemovedMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  // 注文できたら、その番号。カートと入力内容を空にしても、下の「カートが空なら戻す」に引っかからないようにする
  const [placedId, setPlacedId] = useState<string | null>(null);
  const { state, retry } = useQuote(
    lines,
    coupon,
    (message) => {
      setCoupon(null);
      setRemovedMessage(message);
    },
    checkout.payment,
  );

  if (placedId !== null) return <Navigate to={`/orders/${placedId}/complete`} replace />;
  if (lines.length === 0) return <Navigate to="/cart" replace />;
  if (checkout.shipping === null) return <Navigate to="/checkout/shipping" replace />;
  if (checkout.payment === null) return <Navigate to="/checkout/payment" replace />;
  const { shipping, payment } = checkout;

  async function placeOrder() {
    setSubmitting(true);
    setOrderError(null);
    try {
      const order = await postJson<Order>("/api/orders", {
        items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
        ...(coupon === null ? {} : { couponCode: coupon }),
        paymentMethod: payment,
        shipping,
      });
      setPlacedId(order.id);
      checkout.reset();
      // 壊した版 checkout-05：注文後もカートが空にならない
      if (__SCREEN_VARIANT__ !== "checkout-05") clear();
    } catch (e) {
      // 失敗したら確認画面のまま。入力内容とカートは残し、もう一度押せるようにする
      setOrderError(
        e instanceof RejectedError ? e.message : "通信に失敗しました。もう一度お試しください",
      );
      setSubmitting(false);
    }
  }

  const paymentLabel = PAYMENT_METHODS.find((m) => m.id === payment)?.label ?? "";

  return (
    <section className="checkout-page">
      <h1>ご注文内容の確認</h1>
      <CheckoutSteps current="確認" />

      <section className="review-section" aria-labelledby="review-shipping">
        <h2 id="review-shipping">お届け先</h2>
        <dl data-testid="review-shipping">
          <dt>氏名</dt>
          <dd>{shipping.name}</dd>
          <dt>郵便番号</dt>
          <dd>{shipping.postalCode}</dd>
          <dt>住所</dt>
          <dd>
            {shipping.prefecture}
            {shipping.address}
          </dd>
          <dt>電話番号</dt>
          <dd>{shipping.phone}</dd>
        </dl>
        <Link to="/checkout/shipping" aria-label="お届け先を変更する">
          変更する
        </Link>
      </section>

      <section className="review-section" aria-labelledby="review-payment">
        <h2 id="review-payment">支払い方法</h2>
        <p data-testid="review-payment">{paymentLabel}</p>
        <Link to="/checkout/payment" aria-label="支払い方法を変更する">
          変更する
        </Link>
      </section>

      <section className="review-section" aria-labelledby="review-items">
        <h2 id="review-items">ご注文の品</h2>
        {removedMessage !== null && (
          <p className="field-error" role="alert">
            {removedMessage}
          </p>
        )}
        {state.status === "loading" && <p role="status">計算中</p>}
        {state.status === "error" && <LoadError onRetry={retry} />}
        {state.status === "ok" && <ReviewAmounts quote={state.data} />}
        <p>
          <Link to="/cart">カートを変更する</Link>
        </p>
      </section>

      {orderError !== null && (
        <p className="load-error" role="alert">
          {orderError}
        </p>
      )}
      {submitting && (
        <p role="status" className="notice">
          注文を確定しています
        </p>
      )}
      <p>
        <button
          type="button"
          className="button"
          // 処理中は押せない（二重注文しない）
          disabled={submitting || state.status !== "ok"}
          onClick={() => void placeOrder()}
        >
          注文を確定する
        </button>
      </p>
    </section>
  );
}

function ReviewAmounts({ quote }: { quote: Quote }) {
  return (
    <>
      <ul className="review-lines">
        {quote.lines.map((line, i) => (
          <li key={i} data-testid="review-line">
            {line.name} × {line.quantity}（{yen(line.lineTotal)}）
          </li>
        ))}
      </ul>
      <dl className="summary" aria-label="金額の内訳">
        <dt>小計</dt>
        <dd data-testid="summary-subtotal">{yen(quote.subtotal)}</dd>
        {quote.coupon && (
          <>
            <dt>割引（{quote.coupon.code}）</dt>
            <dd data-testid="summary-discount">-{yen(quote.discount)}</dd>
          </>
        )}
        <dt>送料</dt>
        <dd data-testid="summary-shipping">{yen(quote.shipping)}</dd>
        {quote.paymentFee > 0 && (
          <>
            <dt>代引き手数料</dt>
            <dd data-testid="summary-payment-fee">{yen(quote.paymentFee)}</dd>
          </>
        )}
        <dt>合計</dt>
        <dd data-testid="summary-total">{yen(quote.total)}</dd>
      </dl>
    </>
  );
}
