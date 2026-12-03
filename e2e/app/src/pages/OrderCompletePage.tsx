import { Link, useParams } from "react-router";
import { NotFoundPage } from "./NotFoundPage.tsx";

export function OrderCompletePage() {
  const { id = "" } = useParams();
  if (!/^SC-\d{4,}$/.test(id)) return <NotFoundPage />;
  return (
    <section className="checkout-page">
      <h1>注文完了</h1>
      <p>ご注文を受け付けました。</p>
      <p>
        注文番号：<strong data-testid="order-number">{id}</strong>
      </p>
      <p>
        <Link to="/orders">注文履歴へ</Link>
      </p>
    </section>
  );
}
