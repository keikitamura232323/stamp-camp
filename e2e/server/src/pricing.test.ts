import { describe, expect, it } from "vitest";
import { checkCoupon, quote, type QuoteRequest } from "./pricing.ts";
import { SERVER_VARIANTS, type Variant } from "./variant.ts";

// 商品（docs/prep/05）：1 LEDランタン 3,480円、2 オイルランタン 2,980円、4 ヘッドライト 1,985円、
// 5 たいまつ 980円、7 寝袋 5,000円、8 テント 12,800円、13 携帯食 1,000円
const item = (productId: number, quantity = 1) => ({ productId, quantity });

describe("金額の計算（正常版）", () => {
  it("小計は単価×数量の合計で、5,000円未満なら送料500円", () => {
    const q = quote({ items: [item(5, 2), item(13, 1)] }, "normal");
    expect(q.lines.map((l) => l.lineTotal)).toEqual([1960, 1000]);
    expect(q).toMatchObject({
      subtotal: 2960,
      discount: 0,
      discountedSubtotal: 2960,
      shipping: 500,
      paymentFee: 0,
      total: 3460,
      coupon: null,
      couponRemoved: null,
    });
  });

  it("割引後小計がちょうど5,000円なら送料0円", () => {
    const q = quote({ items: [item(7)] }, "normal");
    expect(q).toMatchObject({ subtotal: 5000, shipping: 0, total: 5000 });
  });

  it("4,999円以下なら送料500円", () => {
    const q = quote({ items: [item(1), item(5)] }, "normal"); // 4,460円
    expect(q).toMatchObject({ subtotal: 4460, shipping: 500 });
  });

  it("WELCOME10 は10%引きで、1円未満は切り捨て", () => {
    const q = quote({ items: [item(4)], couponCode: "WELCOME10" }, "normal");
    expect(q).toMatchObject({
      subtotal: 1985,
      discount: 198,
      discountedSubtotal: 1787,
      shipping: 500,
      total: 2287,
    });
    expect(q.coupon).toEqual({ code: "WELCOME10", description: "小計の10%引き", discount: 198 });
  });

  it("送料は割引後の小計で判定する", () => {
    // 寝袋 5,000円に CAMP500 → 4,500円なので送料500円
    const q = quote({ items: [item(7)], couponCode: "CAMP500" }, "normal");
    expect(q).toMatchObject({
      discount: 500,
      discountedSubtotal: 4500,
      shipping: 500,
      total: 5000,
    });
  });

  it("代金引換なら手数料330円", () => {
    const q = quote({ items: [item(8)], paymentMethod: "cod" }, "normal");
    expect(q).toMatchObject({ subtotal: 12800, shipping: 0, paymentFee: 330, total: 13130 });
    expect(quote({ items: [item(8)], paymentMethod: "bank" }, "normal").paymentFee).toBe(0);
    expect(quote({ items: [item(8)], paymentMethod: "konbini" }, "normal").paymentFee).toBe(0);
  });

  it("クーポンの入力は、前後の空白を取り除き、大文字小文字を区別しない", () => {
    const q = quote({ items: [item(1)], couponCode: "  welcome10 " }, "normal");
    expect(q.coupon?.code).toBe("WELCOME10");
  });

  it("同じ商品の行が2つあっても、行ごとに計算する", () => {
    const q = quote({ items: [item(5), item(5)] }, "normal");
    expect(q.lines).toHaveLength(2);
    expect(q.subtotal).toBe(1960);
  });

  it("条件を満たさなくなったクーポンは外し、理由を返す", () => {
    const q = quote({ items: [item(2)], couponCode: "CAMP500" }, "normal"); // 2,980円
    expect(q.coupon).toBeNull();
    expect(q.discount).toBe(0);
    expect(q.couponRemoved).toEqual({
      code: "CAMP500",
      message: "小計が3,000円未満になったため、クーポン「CAMP500」を外しました",
    });
  });

  it("使えないクーポンが送られてきたら外し、理由を返す", () => {
    expect(quote({ items: [item(1)], couponCode: "OLDMAP" }, "normal").couponRemoved).toEqual({
      code: "OLDMAP",
      message: "このクーポンは有効期限が切れています",
    });
    expect(quote({ items: [item(1)], couponCode: "NOPE" }, "normal").couponRemoved).toEqual({
      code: "NOPE",
      message: "クーポンが見つかりません",
    });
  });
});

describe("クーポンの判定（正常版）", () => {
  it.each([
    ["WELCOME10", 100, true],
    ["CAMP500", 3000, true],
    ["CAMP500", 2999, false],
    ["OLDMAP", 10000, false],
    ["NOPE", 10000, false],
  ])("%s（小計 %i円）→ 使える: %s", (code, subtotal, ok) => {
    expect(checkCoupon(code, subtotal, "normal").ok).toBe(ok);
  });

  it("理由の文言", () => {
    const message = (code: string, subtotal: number) => {
      const check = checkCoupon(code, subtotal, "normal");
      return check.ok ? null : check.message;
    };
    expect(message("NOPE", 5000)).toBe("クーポンが見つかりません");
    expect(message("OLDMAP", 5000)).toBe("このクーポンは有効期限が切れています");
    expect(message("CAMP500", 2980)).toBe("このクーポンは小計3,000円以上で使えます");
  });
});

describe("壊した版", () => {
  it("price-01：10%引きの端数を四捨五入する（ヘッドライト 1,985円で199円引き）", () => {
    const request = { items: [item(4)], couponCode: "WELCOME10" };
    expect(quote(request, "normal").discount).toBe(198);
    expect(quote(request, "price-01").discount).toBe(199);
  });

  it("price-02：割引後小計ちょうど5,000円で送料がかかる", () => {
    const request = { items: [item(7)] };
    expect(quote(request, "normal").shipping).toBe(0);
    expect(quote(request, "price-02").shipping).toBe(500);
    expect(quote({ items: [item(7), item(5)] }, "price-02").shipping).toBe(0);
  });

  it("price-04：期限切れの OLDMAP が通る", () => {
    expect(checkCoupon("OLDMAP", 5000, "normal").ok).toBe(false);
    expect(checkCoupon("OLDMAP", 5000, "price-04").ok).toBe(true);
    expect(quote({ items: [item(1)], couponCode: "OLDMAP" }, "price-04").discount).toBe(300);
  });

  // 壊した版は、関係のない条件では正常版と同じ結果を返す
  const unrelated: Record<string, QuoteRequest[]> = {
    "price-01": [
      { items: [item(7)], couponCode: "WELCOME10" }, // 500円ちょうど
      { items: [item(1)], couponCode: "CAMP500" },
      { items: [item(7)] },
    ],
    "price-02": [
      { items: [item(4)], couponCode: "WELCOME10" },
      { items: [item(8)] },
      { items: [item(1)] },
    ],
    "price-04": [
      { items: [item(4)], couponCode: "WELCOME10" },
      { items: [item(2)], couponCode: "CAMP500" },
      { items: [item(7)] },
    ],
  };
  const priceVariants: Variant[] = SERVER_VARIANTS.filter((v) => v.startsWith("price-"));

  it.each(priceVariants)("%s は、関係のない条件では正常版と同じ金額を返す", (variant) => {
    for (const request of unrelated[variant] ?? []) {
      expect(quote(request, variant)).toEqual(quote(request, "normal"));
    }
  });

  it.each(SERVER_VARIANTS.filter((v) => !v.startsWith("price-")))(
    "%s は、金額の計算を変えない",
    (variant) => {
      for (const request of Object.values(unrelated).flat()) {
        expect(quote(request, variant)).toEqual(quote(request, "normal"));
      }
      expect(checkCoupon("OLDMAP", 5000, variant).ok).toBe(false);
    },
  );
});
