import { useEffect, useEffectEvent, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { LoadError } from "../components/LoadError.tsx";
import type { ProductList } from "../lib/api.ts";
import {
  CATEGORIES,
  isPriceRangeInvalid,
  parseFilters,
  SORTS,
  toSearchParams,
  type Filters,
} from "../lib/filters.ts";
import { yen } from "../lib/format.ts";
import { useFetch } from "../lib/useFetch.ts";

// 検索語は、入力が止まって300ms後に検索する（docs/prep/01）
const SEARCH_DELAY_MS = 300;

export function ProductListPage() {
  const [params, setParams] = useSearchParams();
  const filters = parseFilters(params);
  const [keyword, setKeyword] = useState(filters.q);

  const update = (change: Partial<Filters>) => {
    setParams(toSearchParams({ ...parseFilters(params), ...change }), { replace: true });
  };

  const applyKeyword = useEffectEvent((value: string) => {
    if (value !== filters.q) update({ q: value });
  });
  useEffect(() => {
    const timer = setTimeout(() => applyKeyword(keyword), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [keyword]);

  const invalidRange = isPriceRangeInvalid(filters);
  const query = toSearchParams(filters).toString();
  const { state, retry } = useFetch<ProductList>(
    invalidRange ? null : `/api/products${query === "" ? "" : `?${query}`}`,
  );

  const failed = state.status === "error" || state.status === "not_found";
  // 壊した版 error-01：通信に失敗しても、エラーを出さず「読み込み中」のまま止まる
  const hideFailure = __SCREEN_VARIANT__ === "error-01";

  const toggleCategory = (id: Filters["categories"][number], checked: boolean) => {
    const categories = checked
      ? [...filters.categories, id]
      : filters.categories.filter((c) => c !== id);
    update({ categories });
  };

  return (
    <div className="shop-layout">
      <aside className="filters" aria-label="条件">
        <label>
          商品名で探す
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="例：ランタン"
          />
        </label>

        <fieldset>
          <legend>カテゴリ</legend>
          {CATEGORIES.map((c) => (
            <label key={c.id}>
              <input
                type="checkbox"
                checked={filters.categories.includes(c.id)}
                onChange={(e) => toggleCategory(c.id, e.target.checked)}
              />{" "}
              {c.name}
            </label>
          ))}
        </fieldset>

        <fieldset>
          <legend>価格帯（円）</legend>
          <label>
            下限
            <input
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={filters.minPrice}
              onChange={(e) => update({ minPrice: e.target.value })}
              aria-invalid={invalidRange}
              aria-describedby={invalidRange ? "price-error" : undefined}
            />
          </label>
          <label>
            上限
            <input
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={filters.maxPrice}
              onChange={(e) => update({ maxPrice: e.target.value })}
              aria-invalid={invalidRange}
              aria-describedby={invalidRange ? "price-error" : undefined}
            />
          </label>
          {invalidRange && (
            <p id="price-error" className="field-error" role="alert">
              価格の下限は上限以下にしてください
            </p>
          )}
        </fieldset>

        <label>
          <input
            type="checkbox"
            checked={filters.inStock}
            onChange={(e) => update({ inStock: e.target.checked })}
          />{" "}
          在庫ありのみ
        </label>

        <label>
          並び替え
          <select
            value={filters.sort}
            onChange={(e) => update({ sort: e.target.value as Filters["sort"] })}
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </aside>

      <section aria-labelledby="list-heading">
        <div className="results-header">
          <h1 id="list-heading">商品一覧</h1>
          {state.status === "ok" && <p data-testid="result-count">{state.data.total}件</p>}
        </div>

        {!invalidRange && (state.status === "loading" || (failed && hideFailure)) && (
          <p role="status">読み込み中</p>
        )}
        {failed && !hideFailure && <LoadError onRetry={retry} />}
        {state.status === "ok" && state.data.items.length === 0 && (
          <p>条件に合う品が見つかりません</p>
        )}
        {state.status === "ok" && state.data.items.length > 0 && (
          <ul className="product-grid" aria-label="商品">
            {state.data.items.map((p) => (
              <li key={p.id} className="product-card" data-testid="product-card">
                <Link to={`/items/${p.id}`}>{p.name}</Link>
                <p className="muted">{p.categoryName}</p>
                <p className="price" data-testid="product-price">
                  {yen(p.price)}
                </p>
                {p.stock === 0 ? <p className="sold-out">在庫切れ</p> : <p>在庫あり</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
