import { Hono } from "hono";
import { CATEGORIES, PRODUCTS } from "../data/products.ts";
import { ProductQuerySchema, searchProducts, toView } from "../catalog.ts";
import type { SessionEnv, SessionState } from "../session.ts";
import type { Variant } from "../variant.ts";

function views(session: SessionState) {
  return PRODUCTS.map((p) => toView(p, session.stock.get(p.id) ?? 0));
}

export function productRoutes(variant: Variant): Hono<SessionEnv> {
  const api = new Hono<SessionEnv>();

  api.get("/categories", (c) => c.json({ items: CATEGORIES }));

  api.get("/products", (c) => {
    const parsed = ProductQuerySchema.safeParse({
      ...c.req.query(),
      category: c.req.queries("category") ?? [],
    });
    if (!parsed.success) {
      const message = parsed.error.issues.find((i) => i.code === "custom")?.message;
      return c.json(
        { error: "invalid_request", message: message ?? "検索の条件が正しくありません" },
        400,
      );
    }
    const items = searchProducts(views(c.get("session")), parsed.data, variant);
    return c.json({ items, total: items.length });
  });

  api.get("/products/:id", (c) => {
    const id = Number(c.req.param("id"));
    const product = Number.isInteger(id) ? PRODUCTS.find((p) => p.id === id) : undefined;
    if (!product) {
      return c.json({ error: "not_found", message: "商品が見つかりません" }, 404);
    }
    return c.json(toView(product, c.get("session").stock.get(product.id) ?? 0));
  });

  return api;
}
