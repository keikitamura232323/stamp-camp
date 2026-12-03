import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.ts";
import { SERVER_VARIANTS } from "../variant.ts";

const screenDir = mkdtempSync(join(tmpdir(), "stamp-camp-screen-"));
writeFileSync(join(screenDir, "index.html"), "<!doctype html><title>shop</title>");

const post = (app: ReturnType<typeof createApp>, path: string, body: unknown) =>
  app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("金額のAPI", () => {
  const app = createApp({ screenDir });

  it("POST /api/cart/quote は金額の内訳を返す", async () => {
    const res = await post(app, "/api/cart/quote", {
      items: [{ productId: 4, quantity: 1 }],
      couponCode: "welcome10",
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      lines: [
        { productId: 4, name: "ヘッドライト", price: 1985, quantity: 1, lineTotal: 1985, stock: 8 },
      ],
      subtotal: 1985,
      coupon: { code: "WELCOME10", description: "小計の10%引き", discount: 198 },
      discount: 198,
      discountedSubtotal: 1787,
      shipping: 500,
      paymentFee: 0,
      total: 2287,
      couponRemoved: null,
    });
  });

  it.each([
    ["空のカート", { items: [] }],
    ["ない商品", { items: [{ productId: 999, quantity: 1 }] }],
    ["数量0", { items: [{ productId: 1, quantity: 0 }] }],
    ["数量11", { items: [{ productId: 1, quantity: 11 }] }],
    ["小数の数量", { items: [{ productId: 1, quantity: 1.5 }] }],
    ["知らない支払い方法", { items: [{ productId: 1, quantity: 1 }], paymentMethod: "card" }],
    ["JSONでない", "not json"],
  ])("おかしな内容には400を返す（%s）", async (_, body) => {
    const res = await post(app, "/api/cart/quote", body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "invalid_request",
      message: "カートの内容が正しくありません",
    });
  });
});

describe("クーポンのAPI", () => {
  const app = createApp({ screenDir });
  const items = [{ productId: 1, quantity: 1 }]; // 3,480円

  it("使えるクーポンなら、適用した金額を返す", async () => {
    const res = await post(app, "/api/cart/coupon", { items, code: " camp500 " });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      coupon: { code: "CAMP500", discount: 500 },
      total: 3480,
    });
  });

  it.each([
    ["NOPE", items, "クーポンが見つかりません"],
    ["", items, "クーポンが見つかりません"],
    ["OLDMAP", items, "このクーポンは有効期限が切れています"],
    ["CAMP500", [{ productId: 2, quantity: 1 }], "このクーポンは小計3,000円以上で使えます"],
  ])("使えないクーポン（%s）には422と理由を返す", async (code, items, message) => {
    const res = await post(app, "/api/cart/coupon", { items, code });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "coupon_invalid", message });
  });

  it("GETは受け付けない", async () => {
    const res = await app.request("/api/cart/quote");
    expect(res.status).toBe(404);
  });
});

describe("版の名前はブラウザに届かない（金額とクーポン）", () => {
  const requests: [string, unknown][] = [
    ["/api/cart/quote", { items: [{ productId: 4, quantity: 1 }], couponCode: "WELCOME10" }],
    ["/api/cart/quote", { items: [{ productId: 7, quantity: 1 }], couponCode: "OLDMAP" }],
    ["/api/cart/quote", { items: [] }],
    ["/api/cart/coupon", { items: [{ productId: 7, quantity: 1 }], code: "OLDMAP" }],
    ["/api/cart/coupon", { items: [{ productId: 2, quantity: 1 }], code: "CAMP500" }],
  ];

  it.each(SERVER_VARIANTS)(
    "%s で起動しても、応答の本文とヘッダーに版の名前が出ない",
    async (variant) => {
      const app = createApp({ screenDir, variant });
      for (const [path, body] of requests) {
        const res = await post(app, path, body);
        const text = (await res.text()) + JSON.stringify([...res.headers]);
        expect(text).not.toContain(variant);
        expect(text).not.toMatch(/variant/i);
      }
    },
  );
});
