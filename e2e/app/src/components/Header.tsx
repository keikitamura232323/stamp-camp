import { Link } from "react-router";
import { totalQuantity } from "../lib/cart.ts";
import { useCart } from "./CartProvider.tsx";

export function Header() {
  const { lines } = useCart();
  const count = totalQuantity(lines);
  return (
    <header className="site-header">
      <Link to="/" className="site-logo">
        Stamp Camp 道具屋
      </Link>
      <nav aria-label="メイン" className="site-nav">
        <Link to="/cart">
          カート
          {count > 0 && (
            <span className="cart-badge" data-testid="cart-badge" aria-label={`${count}点`}>
              {count}
            </span>
          )}
        </Link>
        <Link to="/orders">注文履歴</Link>
      </nav>
    </header>
  );
}
