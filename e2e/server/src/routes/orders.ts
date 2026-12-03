import { Hono, type Context } from "hono";
import { createOrder, OrderRequestSchema } from "../orders.ts";
import { UnknownProductError } from "../pricing.ts";
import type { SessionEnv } from "../session.ts";
import type { Variant } from "../variant.ts";

async function readJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return undefined;
  }
}

export type OrderRouteOptions = {
  variant: Variant;
  // 注文の確定にかける時間（docs/prep/01 の「処理中（約1秒）」）。普通の応答の遅れに足す
  processingMs: number;
};

export function orderRoutes({ variant, processingMs }: OrderRouteOptions): Hono<SessionEnv> {
  const api = new Hono<SessionEnv>();

  api.post("/orders", async (c) => {
    const parsed = OrderRequestSchema.safeParse(await readJson(c));
    if (!parsed.success) {
      return c.json({ error: "invalid_request", message: "注文の内容が正しくありません" }, 400);
    }
    if (processingMs > 0) await new Promise((resolve) => setTimeout(resolve, processingMs));

    const { stock, orders } = c.get("session");
    let result;
    try {
      result = createOrder(orders, stock, parsed.data, variant, new Date());
    } catch (error) {
      if (error instanceof UnknownProductError) {
        return c.json({ error: "invalid_request", message: "注文の内容が正しくありません" }, 400);
      }
      throw error;
    }
    if (result.ok) return c.json(result.order, 201);
    switch (result.error) {
      case "invalid_shipping":
        return c.json(
          {
            error: "invalid_shipping",
            message: "お届け先の入力に誤りがあります",
            fields: result.fields,
          },
          422,
        );
      case "coupon_invalid":
        return c.json({ error: "coupon_invalid", message: result.message }, 409);
      case "out_of_stock":
        return c.json(
          {
            error: "out_of_stock",
            message: "在庫が足りない商品があります。カートを確かめてください",
          },
          409,
        );
    }
  });

  return api;
}
