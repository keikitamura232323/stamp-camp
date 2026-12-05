import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App.tsx";
import { CartProvider } from "./components/CartProvider.tsx";
import { CheckoutProvider } from "./components/CheckoutProvider.tsx";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("#root が見つかりません");

// 画面の移動（URLのクエリの書き換えを含む）を、React の transition にしない。
// transition にすると、チェックボックスを押してもすぐには表示が切り替わらず、
// Playwright の check() が「押しても状態が変わらない」として失敗するため。
createRoot(root).render(
  <StrictMode>
    <BrowserRouter useTransitions={false}>
      <CartProvider>
        <CheckoutProvider>
          <App />
        </CheckoutProvider>
      </CartProvider>
    </BrowserRouter>
  </StrictMode>,
);
