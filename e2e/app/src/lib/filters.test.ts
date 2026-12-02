import { describe, expect, it } from "vitest";
import { isPriceRangeInvalid, parseFilters, toSearchParams } from "./filters.ts";

const parse = (query: string) => parseFilters(new URLSearchParams(query));

describe("URLのクエリと条件", () => {
  it("何もなければ既定の条件", () => {
    expect(parse("")).toEqual({
      q: "",
      categories: [],
      minPrice: "",
      maxPrice: "",
      inStock: false,
      sort: "recommended",
    });
  });

  it("読み書きすると元に戻る", () => {
    const query =
      "q=%E3%83%A9%E3%83%B3%E3%82%BF%E3%83%B3&category=light&category=map&minPrice=1000&maxPrice=5000&inStock=true&sort=price_desc";
    expect(toSearchParams(parse(query)).toString()).toBe(query);
  });

  it("おかしな値は指定なしとして扱う", () => {
    expect(parse("category=dragon&minPrice=-1&maxPrice=1.5&sort=random&inStock=yes")).toEqual(
      parse(""),
    );
  });

  it("既定の値と空白だけの検索語はURLに書かない", () => {
    expect(toSearchParams(parse("q=%20%20&sort=recommended")).toString()).toBe("");
  });
});

describe("isPriceRangeInvalid", () => {
  it.each([
    ["minPrice=5000&maxPrice=1000", true],
    ["minPrice=5000&maxPrice=5000", false],
    ["minPrice=900&maxPrice=1000", false],
    ["minPrice=5000", false],
  ])("%s → %s", (query, expected) => {
    expect(isPriceRangeInvalid(parse(query))).toBe(expected);
  });
});
