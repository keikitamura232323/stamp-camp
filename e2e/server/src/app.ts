import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { latency } from "./latency.ts";
import { cartRoutes } from "./routes/cart.ts";
import { orderRoutes } from "./routes/orders.ts";
import { productRoutes } from "./routes/products.ts";
import { session, SessionStore, type SessionEnv } from "./session.ts";
import type { Variant } from "./variant.ts";

export type AppOptions = {
  // ビルド済みの画面を置いたフォルダ
  screenDir: string;
  // フォントを置いたフォルダ（e2e/app/fonts）。/fonts/ で配る。画面の版に関係なく同じもの
  fontsDir?: string;
  variant?: Variant;
  latency?: { minMs: number; maxMs: number; seed: number };
  sessions?: SessionStore;
  // 注文の確定にかける時間（ミリ秒）。既定は0（ユニットテスト用）。起動時は1,000
  orderProcessingMs?: number;
};

export function createApp(options: AppOptions): Hono {
  const app = new Hono();
  const variant = options.variant ?? "normal";

  const api = new Hono<SessionEnv>();
  api.use("*", latency(options.latency ?? { minMs: 0, maxMs: 0, seed: 1 }));
  api.use("*", session(options.sessions ?? new SessionStore()));
  api.get("/health", (c) => c.json({ ok: true }));
  api.route("/", productRoutes(variant));
  api.route("/", cartRoutes(variant));
  api.route("/", orderRoutes({ variant, processingMs: options.orderProcessingMs ?? 0 }));
  // 知らない /api/ のURLは、画面のHTMLではなく404のJSONを返す。
  api.all("*", (c) => c.json({ error: "not_found", message: "見つかりません" }, 404));
  app.route("/api", api);

  // フォントを配る。ないフォントは画面のHTMLではなく404にする。
  if (options.fontsDir !== undefined) {
    const fontsDir = options.fontsDir;
    app.use(
      "/fonts/*",
      serveStatic({ root: fontsDir, rewriteRequestPath: (path) => path.replace(/^\/fonts/, "") }),
    );
    app.get("/fonts/*", (c) => c.text("見つかりません", 404));
  }

  // ビルド済みの画面を配る。知らないURLにも画面のHTMLを返し、
  // 画面側のルーターに任せる（/cart などを直接開けるようにするため）。
  app.use("*", serveStatic({ root: options.screenDir }));
  app.get("*", serveStatic({ root: options.screenDir, path: "index.html" }));

  return app;
}
