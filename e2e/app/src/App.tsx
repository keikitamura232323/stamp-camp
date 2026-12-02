import { Link, Route, Routes } from "react-router";
import { NotFoundPage } from "./pages/NotFoundPage.tsx";
import { PlaceholderPage } from "./pages/PlaceholderPage.tsx";

// 画面の一覧は docs/prep/01-screens-and-features.md の9画面。
// 骨組みの段階では、どれも仮の表示。
export function App() {
  return (
    <>
      <header>
        <Link to="/">Stamp Camp 道具屋</Link>
        <nav aria-label="メイン">
          <Link to="/cart">カート</Link> <Link to="/orders">注文履歴</Link>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<PlaceholderPage title="商品一覧" />} />
          <Route path="/items/:id" element={<PlaceholderPage title="商品詳細" />} />
          <Route path="/cart" element={<PlaceholderPage title="カート" />} />
          <Route path="/checkout/shipping" element={<PlaceholderPage title="お届け先" />} />
          <Route path="/checkout/payment" element={<PlaceholderPage title="支払い方法" />} />
          <Route path="/checkout/review" element={<PlaceholderPage title="ご注文内容の確認" />} />
          <Route path="/orders/:id/complete" element={<PlaceholderPage title="注文完了" />} />
          <Route path="/orders" element={<PlaceholderPage title="注文履歴" />} />
          <Route path="/orders/:id" element={<PlaceholderPage title="注文詳細" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </>
  );
}
