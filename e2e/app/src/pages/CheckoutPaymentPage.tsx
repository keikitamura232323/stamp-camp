import { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { PAYMENT_METHODS } from "../../../server/src/shared/checkout-rules.ts";
import { useCart } from "../components/CartProvider.tsx";
import { useCheckout } from "../components/CheckoutProvider.tsx";
import { CheckoutSteps } from "../components/CheckoutSteps.tsx";

export function CheckoutPaymentPage() {
  const { lines } = useCart();
  const checkout = useCheckout();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  if (lines.length === 0) return <Navigate to="/cart" replace />;
  // お届け先がまだなら、お届け先から
  if (checkout.shipping === null) return <Navigate to="/checkout/shipping" replace />;

  return (
    <section className="checkout-page">
      <h1>支払い方法</h1>
      <CheckoutSteps current="支払い方法" />
      <form
        className="checkout-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (checkout.payment === null) {
            setError("支払い方法を選んでください");
            return;
          }
          void navigate("/checkout/review");
        }}
      >
        <fieldset
          className="payment-methods"
          aria-describedby={error === null ? undefined : "payment-error"}
        >
          <legend>支払い方法</legend>
          {PAYMENT_METHODS.map((m) => (
            <label key={m.id}>
              <input
                type="radio"
                name="payment"
                value={m.id}
                checked={checkout.payment === m.id}
                onChange={() => {
                  // 選んだらすぐ残す（「戻る」でお届け先に戻っても消えないように）
                  checkout.setPayment(m.id);
                  setError(null);
                }}
              />
              {m.label}
            </label>
          ))}
        </fieldset>
        {error !== null && (
          <p id="payment-error" className="field-error" data-testid="error-payment">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="button"
            className="link-button"
            onClick={() => void navigate("/checkout/shipping")}
          >
            戻る
          </button>
          <button type="submit" className="button">
            次へ
          </button>
        </div>
      </form>
    </section>
  );
}
