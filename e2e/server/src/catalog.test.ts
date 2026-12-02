import { describe, expect, it } from "vitest";
import { ProductQuerySchema, searchProducts, toView, type ProductQuery } from "./catalog.ts";
import { PRODUCTS } from "./data/products.ts";
import type { Variant } from "./variant.ts";

const all = PRODUCTS.map((p) => toView(p, p.stock));
const query = (q: Record<string, unknown>): ProductQuery => ProductQuerySchema.parse(q);
const ids = (q: Record<string, unknown>, variant: Variant = "normal") =>
  searchProducts(all, query(q), variant).map((p) => p.id);
const names = (q: Record<string, unknown>, variant: Variant = "normal") =>
  searchProducts(all, query(q), variant).map((p) => p.name);

describe("検索（正常版）", () => {
  it("商品名の部分一致", () => {
    expect(names({ q: "ランタン" })).toEqual(["LEDランタン", "オイルランタン"]);
  });

  it("前後の空白は取り除く", () => {
    expect(names({ q: "  ランタン　" })).toEqual(["LEDランタン", "オイルランタン"]);
  });

  it("英字の大文字小文字は区別しない", () => {
    expect(names({ q: "led" })).toEqual(["LEDランタン"]);
    expect(names({ q: "Gps" })).toEqual(["GPSロガー"]);
  });

  it("空白だけなら、絞り込まない", () => {
    expect(ids({ q: "   " })).toHaveLength(30);
  });

  it("当てはまらなければ0件", () => {
    expect(ids({ q: "ドラゴン" })).toEqual([]);
  });
});

describe("絞り込み（正常版）", () => {
  it("カテゴリを複数選ぶと、いずれかに当てはまるもの（OR）", () => {
    const result = searchProducts(all, query({ category: ["light", "food"] }), "normal");
    expect(result).toHaveLength(12);
    expect(new Set(result.map((p) => p.category))).toEqual(new Set(["light", "food"]));
  });

  it("価格帯は、下限・上限とも境界の値を含む", () => {
    const result = names({ minPrice: "1000", maxPrice: "5000", sort: "price_asc" });
    expect(result[0]).toBe("携帯食（3日分）"); // ちょうど1,000円
    expect(result.at(-1)).toBe("寝袋"); // ちょうど5,000円
  });

  it("下限と上限が同じなら、その価格の商品だけ", () => {
    expect(names({ minPrice: "5000", maxPrice: "5000" })).toEqual(["寝袋"]);
  });

  it("在庫ありのみ：在庫0の商品を隠す", () => {
    const result = searchProducts(all, query({ inStock: "true" }), "normal");
    expect(result).toHaveLength(26);
    expect(result.every((p) => p.stock > 0)).toBe(true);
  });
});

describe("並び替え（正常版）", () => {
  it("既定はおすすめ順（おすすめ度が高い順、同じならID順）", () => {
    const result = ids({});
    expect(result.slice(0, 4)).toEqual([1, 7, 13, 19]);
    expect(result.indexOf(22)).toBe(result.indexOf(24) - 1); // どちらも75。ID順で水筒が先
  });

  it("価格の安い順（同じ価格ならID順）", () => {
    const result = ids({ sort: "price_asc" });
    expect(result[0]).toBe(15); // 堅パン 320円
    expect(result.indexOf(21)).toBe(result.indexOf(24) - 1); // どちらも2,200円
  });

  it("価格の高い順は数値で比べる", () => {
    const prices = searchProducts(all, query({ sort: "price_desc" }), "normal").map((p) => p.price);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
    expect(prices[0]).toBe(15000);
  });

  it("新着順", () => {
    expect(ids({ sort: "newest" }).slice(0, 3)).toEqual([23, 11, 6]);
  });
});

describe("サーバー側の壊した版は、正常版と見分けられる", () => {
  it("search-03：上限ちょうどの商品が消える", () => {
    const q = { minPrice: "1000", maxPrice: "5000" };
    expect(names(q)).toContain("寝袋");
    expect(names(q, "search-03")).not.toContain("寝袋");
    expect(names(q, "search-03")).toContain("携帯食（3日分）"); // 下限はそのまま
  });

  it("search-04：在庫ありのみでも在庫0の商品が出る", () => {
    expect(names({ inStock: "true" })).not.toContain("ハンモック");
    expect(names({ inStock: "true" }, "search-04")).toContain("ハンモック");
  });

  it("search-06：価格の高い順で、980円が1,200円より上に来る", () => {
    const normal = names({ sort: "price_desc" });
    const broken = names({ sort: "price_desc" }, "search-06");
    expect(normal.indexOf("防水シート")).toBeLessThan(normal.indexOf("たいまつ"));
    expect(broken.indexOf("たいまつ")).toBeLessThan(broken.indexOf("防水シート"));
  });

  it("壊した版は、関係のない条件では正常版と同じ結果を返す（ずらすルールは1つ）", () => {
    const cases = [
      { q: "ランタン" },
      { category: ["camp"], sort: "price_asc" },
      { minPrice: "1000", maxPrice: "4999" },
      { sort: "newest" },
    ];
    for (const variant of ["search-03", "search-04", "search-06"] as const) {
      for (const c of cases) expect(ids(c, variant)).toEqual(ids(c));
    }
  });
});

describe("クエリの検証", () => {
  it.each([
    { category: ["dragon"] },
    { minPrice: "-1" },
    { maxPrice: "1.5" },
    { maxPrice: "abc" },
    { sort: "random" },
    { inStock: "yes" },
    { minPrice: "5000", maxPrice: "1000" }, // 下限が上限より大きい
  ])("おかしな条件ははじく（%o）", (q) => {
    expect(ProductQuerySchema.safeParse(q).success).toBe(false);
  });
});
