import { Route, Routes } from "react-router";
import { Header } from "./components/Header.tsx";
import { CartPage } from "./pages/CartPage.tsx";
import { CheckoutPaymentPage } from "./pages/CheckoutPaymentPage.tsx";
import { CheckoutReviewPage } from "./pages/CheckoutReviewPage.tsx";
import { CheckoutShippingPage } from "./pages/CheckoutShippingPage.tsx";
import { OrderCompletePage } from "./pages/OrderCompletePage.tsx";
import { NotFoundPage } from "./pages/NotFoundPage.tsx";
import { PlaceholderPage } from "./pages/PlaceholderPage.tsx";
import { ProductDetailPage } from "./pages/ProductDetailPage.tsx";
import { ProductListPage } from "./pages/ProductListPage.tsx";

// 画面の一覧は docs/prep/01-screens-and-features.md の9画面。
// まだ作っていない画面は仮の表示。
export function App() {
  return (
    <>
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<ProductListPage />} />
          <Route path="/items/:id" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout/shipping" element={<CheckoutShippingPage />} />
          <Route path="/checkout/payment" element={<CheckoutPaymentPage />} />
          <Route path="/checkout/review" element={<CheckoutReviewPage />} />
          <Route path="/orders/:id/complete" element={<OrderCompletePage />} />
          <Route path="/orders" element={<PlaceholderPage title="注文履歴" />} />
          <Route path="/orders/:id" element={<PlaceholderPage title="注文詳細" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </>
  );
}
