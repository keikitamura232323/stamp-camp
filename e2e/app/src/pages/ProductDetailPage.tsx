import { useState } from "react";
import { Link, useParams } from "react-router";
import { useCart } from "../components/CartProvider.tsx";
import { LoadError } from "../components/LoadError.tsx";
import type { Product } from "../lib/api.ts";
import { maxQuantity, yen } from "../lib/format.ts";
import { useFetch } from "../lib/useFetch.ts";

export function ProductDetailPage() {
  const { id = "" } = useParams();
  const valid = /^\d+$/.test(id);
  const { state, retry } = useFetch<Product>(valid ? `/api/products/${id}` : null);

  if (!valid || state.status === "not_found") {
    return (
      <section>
        <h1>商品が見つかりません</h1>
        <Link to="/">商品一覧へ戻る</Link>
      </section>
    );
  }
  if (state.status === "loading") return <p role="status">読み込み中</p>;
  if (state.status === "error") return <LoadError onRetry={retry} />;
  // 商品が変わったら、数量や通知を初めからにする
  return <ProductDetail key={state.data.id} product={state.data} />;
}

function ProductDetail({ product }: { product: Product }) {
  const { add } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const limit = maxQuantity(product.stock);

  return (
    <article className="product-detail">
      <p className="muted">{product.categoryName}</p>
      <h1>{product.name}</h1>
      <p className="price" data-testid="product-price">
        {yen(product.price)}
      </p>
      {product.stock === 0 ? (
        <p className="sold-out" data-testid="stock-status">
          在庫切れ
        </p>
      ) : (
        <p data-testid="stock-status">在庫あり（残り{product.stock}点）</p>
      )}
      <p>{product.description}</p>

      {product.stock > 0 && (
        <form
          className="add-to-cart"
          onSubmit={(e) => {
            e.preventDefault();
            add(product.id, quantity, product.stock);
            setAdded(true);
          }}
        >
          <label>
            数量
            <br />
            <select
              value={quantity}
              onChange={(e) => {
                setQuantity(Number(e.target.value));
                setAdded(false);
              }}
            >
              {Array.from({ length: limit }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="button">
            カートに追加
          </button>
        </form>
      )}
      {product.stock === 0 && (
        <button type="button" className="button" disabled>
          カートに追加
        </button>
      )}
      {added && (
        <p className="notice" role="status">
          カートに追加しました
        </p>
      )}
      <p>
        <Link to="/">商品一覧へ戻る</Link>
      </p>
    </article>
  );
}
