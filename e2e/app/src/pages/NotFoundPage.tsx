import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <section>
      <h1>ページが見つかりません</h1>
      <Link to="/">商品一覧へ戻る</Link>
    </section>
  );
}
