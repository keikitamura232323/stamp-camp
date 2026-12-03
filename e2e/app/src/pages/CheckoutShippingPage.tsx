import { useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import {
  normalizeShipping,
  PREFECTURES,
  validateShipping,
  type ShippingErrors,
  type ShippingField,
  type ShippingInput,
} from "../../../server/src/shared/checkout-rules.ts";
import { useCart } from "../components/CartProvider.tsx";
import { useCheckout } from "../components/CheckoutProvider.tsx";
import { CheckoutSteps } from "../components/CheckoutSteps.tsx";

const EMPTY: ShippingInput = { name: "", postalCode: "", prefecture: "", address: "", phone: "" };
const FIELD_ORDER: ShippingField[] = ["name", "postalCode", "prefecture", "address", "phone"];

export function CheckoutShippingPage() {
  const { lines } = useCart();
  const checkout = useCheckout();
  const navigate = useNavigate();
  const [values, setValues] = useState<ShippingInput>(checkout.shipping ?? EMPTY);
  const [errors, setErrors] = useState<ShippingErrors>({});
  const form = useRef<HTMLFormElement>(null);

  // カートが空のまま開いたら、カートに戻す
  if (lines.length === 0) return <Navigate to="/cart" replace />;

  const update = (field: ShippingField, value: string) =>
    setValues((v) => ({ ...v, [field]: value }));

  function next() {
    const found = validateShipping(values, {
      // 壊した版 checkout-01：郵便番号が6桁でも通る
      allowSixDigitPostalCode: __SCREEN_VARIANT__ === "checkout-01",
    });
    setErrors(found);
    const first = FIELD_ORDER.find((f) => found[f] !== undefined);
    if (first) {
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    checkout.setShipping(normalizeShipping(values));
    void navigate("/checkout/payment");
  }

  const field = (name: ShippingField) => ({
    id: `shipping-${name}`,
    name,
    value: values[name],
    "aria-invalid": errors[name] !== undefined,
    "aria-describedby": errors[name] === undefined ? undefined : `shipping-${name}-error`,
  });
  const error = (name: ShippingField) =>
    errors[name] !== undefined && (
      <p id={`shipping-${name}-error`} className="field-error" data-testid={`error-${name}`}>
        {errors[name]}
      </p>
    );

  return (
    <section className="checkout-page">
      <h1>お届け先</h1>
      <CheckoutSteps current="お届け先" />
      <form
        ref={form}
        className="checkout-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        <div className="form-field">
          <label htmlFor="shipping-name">氏名</label>
          <input
            {...field("name")}
            type="text"
            autoComplete="name"
            onChange={(e) => update("name", e.target.value)}
          />
          {error("name")}
        </div>
        <div className="form-field">
          <label htmlFor="shipping-postalCode">郵便番号</label>
          <input
            {...field("postalCode")}
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="123-4567"
            onChange={(e) => update("postalCode", e.target.value)}
          />
          {error("postalCode")}
        </div>
        <div className="form-field">
          <label htmlFor="shipping-prefecture">都道府県</label>
          <select
            {...field("prefecture")}
            autoComplete="address-level1"
            onChange={(e) => update("prefecture", e.target.value)}
          >
            <option value="">選択してください</option>
            {PREFECTURES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          {error("prefecture")}
        </div>
        <div className="form-field">
          <label htmlFor="shipping-address">住所</label>
          <input
            {...field("address")}
            type="text"
            autoComplete="street-address"
            onChange={(e) => update("address", e.target.value)}
          />
          {error("address")}
        </div>
        <div className="form-field">
          <label htmlFor="shipping-phone">電話番号</label>
          <input
            {...field("phone")}
            type="tel"
            autoComplete="tel"
            placeholder="090-1234-5678"
            onChange={(e) => update("phone", e.target.value)}
          />
          {error("phone")}
        </div>
        <div className="form-actions">
          <Link to="/cart">カートに戻る</Link>
          <button type="submit" className="button">
            次へ
          </button>
        </div>
      </form>
    </section>
  );
}
