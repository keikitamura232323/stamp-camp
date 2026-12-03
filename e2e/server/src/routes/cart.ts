import { Hono, type Context } from "hono";
import {
  checkCoupon,
  CouponRequestSchema,
  quote,
  QuoteRequestSchema,
  subtotalOf,
  UnknownProductError,
} from "../pricing.ts";
import type { Quote } from "../pricing.ts";
import type { SessionEnv, SessionState } from "../session.ts";
import type { Variant } from "../variant.ts";

function invalid(c: Context) {
  return c.json({ error: "invalid_request", message: "カートの内容が正しくありません" }, 400);
}

async function readJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return undefined;
  }
}

// 画面が数量の上限（在庫数と10の小さい方）を出せるよう、行ごとに今の在庫数を添える
function withStock(q: Quote, session: SessionState) {
  return {
    ...q,
    lines: q.lines.map((l) => ({ ...l, stock: session.stock.get(l.productId) ?? 0 })),
  };
}

// カートの金額とクーポン。カートは画面の localStorage にあるので、中身を毎回送ってもらう。
export function cartRoutes(variant: Variant): Hono<SessionEnv> {
  const api = new Hono<SessionEnv>();

  // 金額の内訳を返す。適用済みのクーポンが使えなくなっていたら外して、理由を返す。
  api.post("/cart/quote", async (c) => {
    const parsed = QuoteRequestSchema.safeParse(await readJson(c));
    if (!parsed.success) return invalid(c);
    try {
      return c.json(withStock(quote(parsed.data, variant), c.get("session")));
    } catch (error) {
      if (error instanceof UnknownProductError) return invalid(c);
      throw error;
    }
  });

  // クーポンを適用する。使えないときは422と理由を返す（画面は、適用済みのクーポンを変えない）。
  api.post("/cart/coupon", async (c) => {
    const parsed = CouponRequestSchema.safeParse(await readJson(c));
    if (!parsed.success) return invalid(c);
    try {
      const { items, code } = parsed.data;
      const check = checkCoupon(code, subtotalOf(items), variant);
      if (!check.ok) return c.json({ error: "coupon_invalid", message: check.message }, 422);
      return c.json(
        withStock(quote({ items, couponCode: check.coupon.code }, variant), c.get("session")),
      );
    } catch (error) {
      if (error instanceof UnknownProductError) return invalid(c);
      throw error;
    }
  });

  return api;
}
