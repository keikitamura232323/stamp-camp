import { useState } from "react";
import { Link } from "react-router";
import { useCart } from "../components/CartProvider.tsx";
import { LoadError } from "../components/LoadError.tsx";
import { postJson, RejectedError, type Quote, type QuoteLine } from "../lib/api.ts";
import type { CartLine } from "../lib/cart.ts";
import { maxQuantity, yen } from "../lib/format.ts";
import { useQuote } from "../lib/useQuote.ts";

export function CartPage() {
  const { lines, coupon, setQuantity, remove, setCoupon } = useCart();
  // クーポンが自動で外れたときの理由
  const [removedMessage, setRemovedMessage] = useState<string | null>(null);
  const { state, last, retry } = useQuote(lines, coupon, (message) => {
    setCoupon(null);
    setRemovedMessage(message);
  });

  if (lines.length === 0) {
    return (
      <section>
        <h1>カート</h1>
        <p>カートは空です</p>
        <p>
          <Link to="/">商品一覧へ戻る</Link>
        </p>
      </section>
    );
  }

  // 商品の名前と単価は、最後に受け取った計算結果から引く（計算し直している間も表を出しておくため）
  const products = new Map((last?.lines ?? []).map((l) => [l.productId, l]));
  const ready = lines.every((l) => products.has(l.productId));
  const current = state.status === "ok" ? state.data : null;

  return (
    <section className="cart-page">
      <h1>カート</h1>
      {state.status === "error" && <LoadError onRetry={retry} />}
      {!ready && state.status === "loading" && <p role="status">読み込み中</p>}
      {ready && (
        <>
          <CartTable
            lines={lines}
            products={products}
            current={current}
            onQuantity={setQuantity}
            onRemove={remove}
          />
          <CouponForm
            applied={current?.coupon ?? null}
            removedMessage={removedMessage}
            onApplied={(code) => {
              setCoupon(code);
              setRemovedMessage(null);
            }}
            onRemove={() => {
              setCoupon(null);
              setRemovedMessage(null);
            }}
          />
          {current === null ? (
            state.status === "loading" && (
              <p role="status" className="summary">
                計算中
              </p>
            )
          ) : (
            <>
              <Summary quote={current} />
              <p>
                <Link to="/checkout/shipping" className="button">
                  購入手続きへ
                </Link>
              </p>
            </>
          )}
        </>
      )}
    </section>
  );
}

function CartTable({
  lines,
  products,
  current,
  onQuantity,
  onRemove,
}: {
  lines: readonly CartLine[];
  products: ReadonlyMap<number, QuoteLine>;
  current: Quote | null;
  onQuantity: (index: number, quantity: number) => void;
  onRemove: (index: number) => void;
}) {
  return (
    <table className="cart-table">
      <thead>
        <tr>
          <th scope="col">商品</th>
          <th scope="col">単価</th>
          <th scope="col">数量</th>
          <th scope="col">小計</th>
          <th scope="col">
            <span className="visually-hidden">操作</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line, index) => {
          const product = products.get(line.productId);
          if (!product) return null;
          // 今の数量が上限を超えていても（在庫が減ったときなど）、選べるようにしておく
          const limit = Math.max(maxQuantity(product.stock), line.quantity);
          const lineTotal = current?.lines[index]?.lineTotal;
          return (
            // 同じ商品の行が2つあることもあるので（壊した版 cart-01）、位置で区別する
            <tr key={index} data-testid="cart-line">
              <td>
                <Link to={`/items/${line.productId}`}>{product.name}</Link>
              </td>
              <td>{yen(product.price)}</td>
              <td>
                <select
                  aria-label={`${product.name}の数量`}
                  value={line.quantity}
                  onChange={(e) => onQuantity(index, Number(e.target.value))}
                >
                  {Array.from({ length: limit }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </td>
              <td data-testid="cart-line-total">
                {lineTotal === undefined ? "計算中" : yen(lineTotal)}
              </td>
              <td>
                <button
                  type="button"
                  className="link-button"
                  aria-label={`${product.name}を削除`}
                  onClick={() => onRemove(index)}
                >
                  削除
                </button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function CouponForm({
  applied,
  removedMessage,
  onApplied,
  onRemove,
}: {
  applied: Quote["coupon"];
  removedMessage: string | null;
  onApplied: (code: string) => void;
  onRemove: () => void;
}) {
  const { lines } = useCart();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  async function apply() {
    if (code.trim() === "") {
      setError("クーポンコードを入力してください");
      return;
    }
    setApplying(true);
    setError(null);
    try {
      const quote = await postJson<Quote>("/api/cart/coupon", {
        items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
        code,
      });
      if (quote.coupon) onApplied(quote.coupon.code);
      setCode("");
    } catch (e) {
      // 適用に失敗しても、適用済みのクーポンは変えない
      setError(
        e instanceof RejectedError ? e.message : "通信に失敗しました。もう一度お試しください",
      );
    } finally {
      setApplying(false);
    }
  }

  return (
    <div className="coupon">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void apply();
        }}
      >
        <label htmlFor="coupon-code">クーポンコード</label>
        <div className="coupon-row">
          <input
            id="coupon-code"
            type="text"
            value={code}
            autoComplete="off"
            onChange={(e) => setCode(e.target.value)}
            aria-describedby={error === null ? undefined : "coupon-error"}
            aria-invalid={error !== null}
          />
          <button type="submit" className="button" disabled={applying}>
            適用する
          </button>
        </div>
      </form>
      {error !== null && (
        <p id="coupon-error" className="field-error" role="alert">
          {error}
        </p>
      )}
      {removedMessage !== null && (
        <p className="field-error" role="alert">
          {removedMessage}
        </p>
      )}
      {applied && (
        <p data-testid="applied-coupon">
          適用中のクーポン：{applied.code}（{applied.description}）{" "}
          <button type="button" className="link-button" onClick={onRemove}>
            外す
          </button>
        </p>
      )}
    </div>
  );
}

function Summary({ quote }: { quote: Quote }) {
  return (
    <dl className="summary" aria-label="金額の内訳">
      <dt>小計</dt>
      <dd data-testid="summary-subtotal">{yen(quote.subtotal)}</dd>
      {quote.discount > 0 && (
        <>
          <dt>割引</dt>
          <dd data-testid="summary-discount">-{yen(quote.discount)}</dd>
        </>
      )}
      <dt>送料</dt>
      <dd data-testid="summary-shipping">{yen(quote.shipping)}</dd>
      <dt>合計</dt>
      <dd data-testid="summary-total">{yen(quote.total)}</dd>
    </dl>
  );
}
