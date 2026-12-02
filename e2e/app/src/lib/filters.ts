import type { CategoryId } from "./api.ts";

// 商品一覧の条件。すべてURLのクエリに置く（再読み込みや共有で保たれる）。
export const CATEGORIES: readonly { id: CategoryId; name: string }[] = [
  { id: "light", name: "灯り" },
  { id: "camp", name: "野営" },
  { id: "food", name: "食料" },
  { id: "tool", name: "道具" },
  { id: "map", name: "地図・本" },
];

export const SORTS = [
  { id: "recommended", name: "おすすめ順" },
  { id: "price_asc", name: "価格の安い順" },
  { id: "price_desc", name: "価格の高い順" },
  { id: "newest", name: "新着順" },
] as const;

export type SortId = (typeof SORTS)[number]["id"];

export type Filters = {
  q: string;
  categories: CategoryId[];
  minPrice: string; // 入力欄の値のまま（空なら指定なし）
  maxPrice: string;
  inStock: boolean;
  sort: SortId;
};

const isCategory = (v: string): v is CategoryId => CATEGORIES.some((c) => c.id === v);
const isSort = (v: string | null): v is SortId => SORTS.some((s) => s.id === v);
const isPrice = (v: string | null): v is string => v !== null && /^\d{1,8}$/.test(v);

// URLのクエリから条件を読む。おかしな値は、指定なしとして扱う。
export function parseFilters(params: URLSearchParams): Filters {
  const minPrice = params.get("minPrice");
  const maxPrice = params.get("maxPrice");
  const sort = params.get("sort");
  return {
    q: params.get("q") ?? "",
    categories: params.getAll("category").filter(isCategory),
    minPrice: isPrice(minPrice) ? minPrice : "",
    maxPrice: isPrice(maxPrice) ? maxPrice : "",
    inStock: params.get("inStock") === "true",
    sort: isSort(sort) ? sort : "recommended",
  };
}

// 条件をURLのクエリにする。既定の値は書かない。
export function toSearchParams(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q.trim() !== "") params.set("q", filters.q);
  for (const c of filters.categories) params.append("category", c);
  if (filters.minPrice !== "") params.set("minPrice", filters.minPrice);
  if (filters.maxPrice !== "") params.set("maxPrice", filters.maxPrice);
  if (filters.inStock) params.set("inStock", "true");
  if (filters.sort !== "recommended") params.set("sort", filters.sort);
  return params;
}

// 下限が上限より大きい価格帯は、検索せずにエラーを出す（2026-12-02 決定）
export function isPriceRangeInvalid(filters: Filters): boolean {
  return (
    filters.minPrice !== "" &&
    filters.maxPrice !== "" &&
    Number(filters.minPrice) > Number(filters.maxPrice)
  );
}
