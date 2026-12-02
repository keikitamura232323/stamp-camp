import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";

export type AppOptions = {
  // ビルド済みの画面を置いたフォルダ（このパッケージからの相対パス）
  screenDir: string;
};

export function createApp(options: AppOptions): Hono {
  const app = new Hono();

  const api = new Hono();
  api.get("/health", (c) => c.json({ ok: true }));
  // 知らない /api/ のURLは、画面のHTMLではなく404のJSONを返す。
  api.all("*", (c) => c.json({ error: "not_found" }, 404));
  app.route("/api", api);

  // ビルド済みの画面を配る。知らないURLにも画面のHTMLを返し、
  // 画面側のルーターに任せる（/cart などを直接開けるようにするため）。
  app.use("*", serveStatic({ root: options.screenDir }));
  app.get("*", serveStatic({ root: options.screenDir, path: "index.html" }));

  return app;
}
