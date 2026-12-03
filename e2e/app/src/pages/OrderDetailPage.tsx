import { useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { PAYMENT_METHODS } from "../../../server/src/shared/checkout-rules.ts";
import { LoadError } from "../components/LoadError.tsx";
import { ORDER_STATUS_LABELS, postJson, RejectedError, type Order } from "../lib/api.ts";
import { dateTime, yen } from "../lib/format.ts";
import { useFetch } from "../lib/useFetch.ts";

export function OrderDetailPage() {
  const { id = "" } = useParams();
  const { state, retry } = useFetch<Order>(`/api/orders/${encodeURIComponent(id)}`);

  if (state.status === "not_found") {
    return (
      <section className="orders-page">
        <h1>注文が見つかりません</h1>
        <Link to="/orders">注文履歴へ戻る</Link>
      </section>
    );
  }
  if (state.status === "loading") return <p role="status">読み込み中</p>;
  if (state.status === "error") return <LoadError onRetry={retry} />;
  // 注文が変わったら、キャンセルの状態などを初めからにする
  return <OrderDetail key={state.data.id} initial={state.data} />;
}

function OrderDetail({ initial }: { initial: Order }) {
  // キャンセルしたら、再読み込みせずにその場で表示を変える
  const [order, setOrder] = useState(initial);
  const [cancelling, setCancelling] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  async function cancel() {
    setCancelling(true);
    setError(null);
    try {
      setOrder(await postJson<Order>(`/api/orders/${order.id}/cancel`, {}));
      setMessage("注文をキャンセルしました");
    } catch (e) {
      setError(
        e instanceof RejectedError ? e.message : "通信に失敗しました。もう一度お試しください",
      );
    } finally {
      setCancelling(false);
    }
  }

  const { amounts, shipping } = order;
  const paymentLabel = PAYMENT_METHODS.find((m) => m.id === order.payment)?.label ?? "";

  return (
    <section className="orders-page">
      <h1>注文詳細</h1>
      <dl className="order-facts">
        <dt>注文番号</dt>
        <dd data-testid="order-number">{order.id}</dd>
        <dt>日時</dt>
        <dd>{dateTime(order.orderedAt)}</dd>
        <dt>ステータス</dt>
        <dd data-testid="order-status">{ORDER_STATUS_LABELS[order.status]}</dd>
      </dl>

      {message !== null && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      {error !== null && (
        <p className="load-error" role="alert">
          {error}
        </p>
      )}
      {order.cancellable && (
        <p>
          <button
            type="button"
            className="button"
            disabled={cancelling}
            onClick={() => dialog.current?.showModal()}
          >
            キャンセルする
          </button>
        </p>
      )}

      <section className="review-section" aria-labelledby="order-items">
        <h2 id="order-items">ご注文の品</h2>
        <ul className="review-lines">
          {amounts.lines.map((line, i) => (
            <li key={i} data-testid="order-line">
              {line.name} × {line.quantity}（{yen(line.lineTotal)}）
            </li>
          ))}
        </ul>
        <dl className="summary" aria-label="金額の内訳">
          <dt>小計</dt>
          <dd data-testid="summary-subtotal">{yen(amounts.subtotal)}</dd>
          {amounts.coupon && (
            <>
              <dt>割引（{amounts.coupon.code}）</dt>
              <dd data-testid="summary-discount">-{yen(amounts.discount)}</dd>
            </>
          )}
          <dt>送料</dt>
          <dd data-testid="summary-shipping">{yen(amounts.shipping)}</dd>
          {amounts.paymentFee > 0 && (
            <>
              <dt>代引き手数料</dt>
              <dd data-testid="summary-payment-fee">{yen(amounts.paymentFee)}</dd>
            </>
          )}
          <dt>合計</dt>
          <dd data-testid="summary-total">{yen(amounts.total)}</dd>
        </dl>
      </section>

      <section className="review-section" aria-labelledby="order-shipping">
        <h2 id="order-shipping">お届け先</h2>
        <p data-testid="order-shipping">
          {shipping.name}
          <br />〒{shipping.postalCode} {shipping.prefecture}
          {shipping.address}
          <br />
          {shipping.phone}
        </p>
        <h2>支払い方法</h2>
        <p data-testid="order-payment">{paymentLabel}</p>
      </section>

      <p>
        <Link to="/orders">注文履歴へ戻る</Link>
      </p>

      <dialog ref={dialog} className="confirm-dialog" aria-labelledby="cancel-dialog-title">
        <h2 id="cancel-dialog-title">この注文をキャンセルしますか？</h2>
        <p>注文番号 {order.id} をキャンセルします。この操作は取り消せません。</p>
        <div className="form-actions">
          <button
            type="button"
            className="button button-secondary"
            onClick={() => {
              dialog.current?.close();
              // 壊した版 orders-03：「いいえ」を選んでもキャンセルされる
              if (__SCREEN_VARIANT__ === "orders-03") void cancel();
            }}
          >
            いいえ
          </button>
          <button
            type="button"
            className="button"
            onClick={() => {
              dialog.current?.close();
              void cancel();
            }}
          >
            はい
          </button>
        </div>
      </dialog>
    </section>
  );
}
