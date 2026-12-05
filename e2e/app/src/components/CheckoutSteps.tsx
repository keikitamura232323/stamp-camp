const STEPS = ["お届け先", "支払い方法", "確認"] as const;

// 購入フォームの上部に、今どのステップかを出す
export function CheckoutSteps({ current }: { current: (typeof STEPS)[number] }) {
  return (
    <ol className="checkout-steps" aria-label="購入の手順">
      {STEPS.map((step, i) => (
        <li
          key={step}
          aria-current={step === current ? "step" : undefined}
          data-testid={step === current ? "current-step" : undefined}
        >
          {i + 1}. {step}
        </li>
      ))}
    </ol>
  );
}
