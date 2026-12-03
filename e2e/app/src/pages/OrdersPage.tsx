import { Link } from "react-router";
import { LoadError } from "../components/LoadError.tsx";
import { ORDER_STATUS_LABELS, type OrderSummary } from "../lib/api.ts";
import { dateTime, yen } from "../lib/format.ts";
import { useFetch } from "../lib/useFetch.ts";

export function OrdersPage() {
  const { state, retry } = useFetch<{ items: OrderSummary[] }>("/api/orders");

  return (
    <section className="orders-page">
      <h1>注文履歴</h1>
      {state.status === "loading" && <p role="status">読み込み中</p>}
      {(state.status === "error" || state.status === "not_found") && <LoadError onRetry={retry} />}
      {state.status === "ok" && state.data.items.length === 0 && <p>注文はまだありません</p>}
      {state.status === "ok" && state.data.items.length > 0 && (
        <table className="orders-table">
          <thead>
            <tr>
              <th scope="col">注文番号</th>
              <th scope="col">日時</th>
              <th scope="col">合計</th>
              <th scope="col">ステータス</th>
            </tr>
          </thead>
          <tbody>
            {state.data.items.map((order) => (
              <tr key={order.id} data-testid="order-row">
                <td>
                  <Link to={`/orders/${order.id}`}>{order.id}</Link>
                </td>
                <td>{dateTime(order.orderedAt)}</td>
                <td data-testid="order-total">{yen(order.total)}</td>
                <td data-testid="order-status">{ORDER_STATUS_LABELS[order.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
