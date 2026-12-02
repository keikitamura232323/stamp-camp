import { z } from "zod";
import { CATEGORIES, type CategoryId, type Product } from "./data/products.ts";
import type { Variant } from "./variant.ts";

export const SORTS = ["recommended", "price_asc", "price_desc", "newest"] as const;
export type Sort = (typeof SORTS)[number];

const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];
const yen = z.coerce.number().int().min(0).max(10_000_000);

// GET /api/products のクエリ。カテゴリは ?category=light&category=camp のように複数渡せる。
export const ProductQuerySchema = z
  .object({
    q: z.string().max(100).optional(),
    category: z.array(z.enum(CATEGORY_IDS)).default([]),
    minPrice: yen.optional(),
    maxPrice: yen.optional(),
    inStock: z.enum(["true", "false"]).optional(),
    sort: z.enum(SORTS).default("recommended"),
  })
  // 下限が上限より大きい（矛盾した）価格帯はエラーにする（2026-12-02 Keiさん決定）
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: "価格の下限は上限以下にしてください",
    path: ["minPrice"],
  });

export type ProductQuery = z.infer<typeof ProductQuerySchema>;

// 応答に出す商品。在庫はこのブラウザの在庫数。
export type ProductView = Product & { categoryName: string };

export function toView(product: Product, stock: number): ProductView {
  const categoryName = CATEGORIES.find((c) => c.id === product.category)?.name ?? "";
  return { ...product, stock, categoryName };
}

// 検索・絞り込み・並び替え（docs/prep/01 の「検索と絞り込み」）。
export function searchProducts(
  products: readonly ProductView[],
  query: ProductQuery,
  variant: Variant,
): ProductView[] {
  const keyword = (query.q ?? "").trim().toLowerCase();
  const categories = new Set(query.category);

  const matched = products.filter((p) => {
    if (keyword !== "" && !p.name.toLowerCase().includes(keyword)) return false;
    // 複数選んだときは「いずれかに当てはまる」（OR）
    if (categories.size > 0 && !categories.has(p.category)) return false;
    // 価格帯は、下限・上限とも境界の値を含む
    if (query.minPrice !== undefined && p.price < query.minPrice) return false;
    if (query.maxPrice !== undefined) {
      if (variant === "search-03") {
        if (p.price >= query.maxPrice) return false; // 壊した版：上限が「未満」になる
      } else if (p.price > query.maxPrice) return false;
    }
    if (query.inStock === "true" && p.stock === 0) {
      if (variant !== "search-04") return false; // 壊した版：「在庫ありのみ」が効かない
    }
    return true;
  });

  return matched.sort((a, b) => compare(a, b, query.sort, variant) || a.id - b.id);
}

function compare(a: ProductView, b: ProductView, sort: Sort, variant: Variant): number {
  switch (sort) {
    case "recommended":
      return b.recommendScore - a.recommendScore;
    case "price_asc":
      return a.price - b.price;
    case "price_desc":
      if (variant === "search-06") {
        // 壊した版：価格を文字列として比べる（"980" が "1200" より上に来る）
        return compareText(String(b.price), String(a.price));
      }
      return b.price - a.price;
    case "newest":
      return compareText(b.registeredAt, a.registeredAt);
  }
}

// 環境の言語設定に左右されない、文字コード順の比較
function compareText(x: string, y: string): number {
  return x < y ? -1 : x > y ? 1 : 0;
}
