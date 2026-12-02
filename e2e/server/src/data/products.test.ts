import { describe, expect, it } from "vitest";
import { CATEGORIES, PRODUCTS, type Product } from "./products.ts";
import { SAMPLE_ORDERS } from "./sample-orders.ts";

// 商品データが、仕様（docs/prep/01）と、壊した版を見抜くための条件（docs/prep/05）を満たすか。
const inStock = PRODUCTS.filter((p) => p.stock > 0);
const find = (pred: (p: Product) => boolean) => inStock.find(pred);

describe("商品データの形", () => {
  it("30点で、IDは1〜30", () => {
    expect(PRODUCTS.map((p) => p.id)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
  });

  it("5つのカテゴリに6点ずつ", () => {
    for (const c of CATEGORIES) {
      expect(PRODUCTS.filter((p) => p.category === c.id)).toHaveLength(6);
    }
  });

  it("価格は正の整数円、在庫は0〜20の整数", () => {
    for (const p of PRODUCTS) {
      expect(Number.isInteger(p.price) && p.price > 0).toBe(true);
      expect(Number.isInteger(p.stock) && p.stock >= 0 && p.stock <= 20).toBe(true);
    }
  });

  it("名前と登録日は重ならない（新着順が一通りに決まる）", () => {
    expect(new Set(PRODUCTS.map((p) => p.name)).size).toBe(30);
    expect(new Set(PRODUCTS.map((p) => p.registeredAt)).size).toBe(30);
    for (const p of PRODUCTS) expect(p.registeredAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("新着順は商品ID順と違う並びになる", () => {
    const byNew = [...PRODUCTS].sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));
    expect(byNew.map((p) => p.id)).not.toEqual(PRODUCTS.map((p) => p.id));
    expect(byNew.map((p) => p.id)).not.toEqual(PRODUCTS.map((p) => p.id).reverse());
  });

  it("おすすめ度は0〜100の整数", () => {
    for (const p of PRODUCTS) {
      expect(Number.isInteger(p.recommendScore)).toBe(true);
      expect(p.recommendScore).toBeGreaterThanOrEqual(0);
      expect(p.recommendScore).toBeLessThanOrEqual(100);
    }
  });

  it("おすすめ順は、ID順・価格順・新着順のどれとも違う並びになる", () => {
    const ids = (list: Product[]) => list.map((p) => p.id);
    const byId = (a: Product, b: Product) => a.id - b.id;
    const recommended = ids(
      [...PRODUCTS].sort((a, b) => b.recommendScore - a.recommendScore || byId(a, b)),
    );
    const others = [
      ids([...PRODUCTS].sort(byId)),
      ids([...PRODUCTS].sort((a, b) => a.price - b.price || byId(a, b))),
      ids([...PRODUCTS].sort((a, b) => b.price - a.price || byId(a, b))),
      ids([...PRODUCTS].sort((a, b) => b.registeredAt.localeCompare(a.registeredAt))),
    ];
    for (const other of others) expect(recommended).not.toEqual(other);
  });

  it("おすすめ度が同じ商品がある（同じならID順、を試せる）", () => {
    const scores = PRODUCTS.map((p) => p.recommendScore);
    expect(new Set(scores).size).toBeLessThan(scores.length);
  });

  it("同じ価格の商品がある（価格が同じならID順、を試せる）", () => {
    const prices = PRODUCTS.map((p) => p.price);
    expect(new Set(prices).size).toBeLessThan(prices.length);
  });
});

describe("壊した版（優先度A）を見抜ける", () => {
  it("search-03：価格の上限ちょうど（5,000円）と下限ちょうど（1,000円）の在庫ありの商品がある", () => {
    expect(find((p) => p.price === 5000)).toBeDefined();
    expect(find((p) => p.price === 1000)).toBeDefined();
  });

  it("search-04：在庫0の商品が複数のカテゴリにある", () => {
    const soldOut = PRODUCTS.filter((p) => p.stock === 0);
    expect(new Set(soldOut.map((p) => p.category)).size).toBeGreaterThanOrEqual(3);
  });

  it("search-06：数値と文字列で大小が逆になる価格の組（980円と1,200円など）がある", () => {
    const pair = inStock.some((a) =>
      inStock.some((b) => a.price > b.price && String(a.price) < String(b.price)),
    );
    expect(pair).toBe(true);
  });

  it("price-01：10%引きの端数がちょうど0.5以上になる在庫ありの商品がある（切り捨てと四捨五入で額が変わる）", () => {
    const p = find((p) => Math.floor(p.price * 0.1) !== Math.round(p.price * 0.1));
    expect(p).toBeDefined();
  });

  it("price-02：1点で小計がちょうど5,000円になる在庫ありの商品がある", () => {
    expect(find((p) => p.price === 5000)).toBeDefined();
  });

  it("cart-01・cart-02：在庫が2以上の商品がある（同じ品を2回入れられる）", () => {
    expect(find((p) => p.stock >= 2)).toBeDefined();
  });

  it("orders-02：発送済みのサンプル注文が2件あり、存在する商品を指す", () => {
    expect(SAMPLE_ORDERS).toHaveLength(2);
    const ids = new Set(PRODUCTS.map((p) => p.id));
    for (const o of SAMPLE_ORDERS) {
      for (const item of o.items) expect(ids.has(item.productId)).toBe(true);
    }
  });
});

describe("壊した版（優先度B）も見抜ける", () => {
  it("search-01・search-02：英字を含む名前の商品が2点以上ある", () => {
    expect(PRODUCTS.filter((p) => /[A-Za-z]/.test(p.name)).length).toBeGreaterThanOrEqual(2);
  });

  it("price-03：CAMP500 で割引後小計が5,000円を下回る、小計5,000円以上の組み合わせがある", () => {
    expect(find((p) => p.price >= 5000 && p.price - 500 < 5000)).toBeDefined();
  });

  it("price-05：1点で小計が3,000円未満になり、2,500円以上の商品がある（CAMP500 の条件を試せる）", () => {
    expect(find((p) => p.price < 3000 && p.price >= 2500)).toBeDefined();
  });

  it("cart-03：在庫が10未満の商品と、10以上の商品がある（どちらの上限も試せる）", () => {
    expect(find((p) => p.stock < 10)).toBeDefined();
    expect(find((p) => p.stock >= 10)).toBeDefined();
  });
});
