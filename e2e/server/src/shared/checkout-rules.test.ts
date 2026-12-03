import { describe, expect, it } from "vitest";
import { validateShipping, type ShippingInput } from "./checkout-rules.ts";

const valid: ShippingInput = {
  name: "冒険 花子",
  postalCode: "123-4567",
  prefecture: "東京都",
  address: "はじまりの村1-2-3",
  phone: "090-1234-5678",
};

const errorsFor = (patch: Partial<ShippingInput>, sixDigits = false) =>
  validateShipping({ ...valid, ...patch }, { allowSixDigitPostalCode: sixDigits });

describe("お届け先の入力チェック", () => {
  it("正しい入力ならエラーなし", () => {
    expect(validateShipping(valid)).toEqual({});
  });

  it("すべて空なら、すべての欄にエラー", () => {
    expect(
      validateShipping({ name: " ", postalCode: "", prefecture: "", address: "", phone: "" }),
    ).toEqual({
      name: "氏名を入力してください",
      postalCode: "郵便番号を入力してください",
      prefecture: "都道府県を選んでください",
      address: "住所を入力してください",
      phone: "電話番号を入力してください",
    });
  });

  it("氏名は40文字まで", () => {
    expect(errorsFor({ name: "あ".repeat(40) })).toEqual({});
    expect(errorsFor({ name: "あ".repeat(41) }).name).toBe("氏名は40文字以内で入力してください");
  });

  it.each(["1234567", "123-4567", " 123-4567 "])("郵便番号 %s は通る", (postalCode) => {
    expect(errorsFor({ postalCode })).toEqual({});
  });

  it.each(["123456", "123-456", "12345678", "1234-567", "123ー4567", "１２３４５６７", "abc-defg"])(
    "郵便番号 %s は通らない",
    (postalCode) => {
      expect(errorsFor({ postalCode }).postalCode).toBe(
        "郵便番号は7桁の数字で入力してください（例：123-4567）",
      );
    },
  );

  it("壊した版のルール（6桁でも通る）では、6桁が通り、5桁は通らない", () => {
    expect(errorsFor({ postalCode: "123-456" }, true)).toEqual({});
    expect(errorsFor({ postalCode: "123456" }, true)).toEqual({});
    expect(errorsFor({ postalCode: "12345" }, true).postalCode).toBeDefined();
  });

  it("都道府県は47の中から", () => {
    expect(errorsFor({ prefecture: "沖縄県" })).toEqual({});
    expect(errorsFor({ prefecture: "東京" }).prefecture).toBe("都道府県を選び直してください");
  });

  it("住所は100文字まで", () => {
    expect(errorsFor({ address: "あ".repeat(100) })).toEqual({});
    expect(errorsFor({ address: "あ".repeat(101) }).address).toBe(
      "住所は100文字以内で入力してください",
    );
  });

  it.each(["0312345678", "03-1234-5678", "09012345678", "090-1234-5678"])(
    "電話番号 %s は通る",
    (phone) => {
      expect(errorsFor({ phone })).toEqual({});
    },
  );

  it.each([
    "031234567",
    "090123456789",
    "090 1234 5678",
    "(03)1234-5678",
    "０９０１２３４５６７８",
  ])("電話番号 %s は通らない", (phone) => {
    expect(errorsFor({ phone }).phone).toBe(
      "電話番号は10〜11桁の数字で入力してください（ハイフン可）",
    );
  });
});
