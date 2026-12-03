import { describe, expect, it } from "vitest";
import { addToCart, parseCart, removeLine, setLineQuantity, totalQuantity } from "./cart.ts";

describe("addToCart", () => {
  it("同じ商品を追加すると、行は増やさず数量を足す", () => {
    const once = addToCart([], 1, 2, 12);
    const twice = addToCart(once, 1, 3, 12);
    expect(twice).toEqual([{ productId: 1, quantity: 5 }]);
  });

  it("上限は在庫数と10の小さい方", () => {
    expect(addToCart([{ productId: 1, quantity: 8 }], 1, 5, 12)).toEqual([
      { productId: 1, quantity: 10 },
    ]);
    expect(addToCart([{ productId: 8, quantity: 2 }], 8, 5, 3)).toEqual([
      { productId: 8, quantity: 3 },
    ]);
  });

  it("違う商品は別の行になる", () => {
    expect(addToCart([{ productId: 1, quantity: 1 }], 2, 1, 5)).toHaveLength(2);
  });
});

describe("totalQuantity", () => {
  it("バッジは種類数ではなく合計数量", () => {
    expect(
      totalQuantity([
        { productId: 1, quantity: 2 },
        { productId: 2, quantity: 3 },
      ]),
    ).toBe(5);
  });
});

describe("parseCart", () => {
  it.each([
    null,
    "",
    "not json",
    "{}",
    '[{"productId":"1","quantity":1}]',
    '[{"productId":1,"quantity":0}]',
  ])("壊れた保存内容は空のカートとして扱う（%s）", (raw) => {
    expect(parseCart(raw)).toEqual([]);
  });

  it("正しい保存内容は読み込める", () => {
    expect(parseCart('[{"productId":1,"quantity":2}]')).toEqual([{ productId: 1, quantity: 2 }]);
  });
});

describe("行の数量の変更と削除", () => {
  const lines = [
    { productId: 5, quantity: 1 },
    { productId: 5, quantity: 2 },
    { productId: 4, quantity: 1 },
  ];

  it("位置で指した行だけを変える（同じ商品の行が2つあっても）", () => {
    expect(setLineQuantity(lines, 1, 4)).toEqual([
      { productId: 5, quantity: 1 },
      { productId: 5, quantity: 4 },
      { productId: 4, quantity: 1 },
    ]);
  });

  it("位置で指した行だけを消す", () => {
    expect(removeLine(lines, 0)).toEqual([
      { productId: 5, quantity: 2 },
      { productId: 4, quantity: 1 },
    ]);
  });
});
