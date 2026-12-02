import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.ts";
import { SERVER_VARIANTS } from "../variant.ts";

const screenDir = mkdtempSync(join(tmpdir(), "stamp-camp-screen-"));
writeFileSync(join(screenDir, "index.html"), "<!doctype html><title>shop</title>");

type Item = { id: number; name: string; stock: number };

describe("商品API", () => {
  const app = createApp({ screenDir });

  it("GET /api/products は30点を返し、識別子のクッキーを発行する", async () => {
    const res = await app.request("/api/products");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { items: Item[]; total: number };
    expect(body.total).toBe(30);
    expect(body.items).toHaveLength(30);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/^sc_session=[0-9a-f-]{36};/);
    expect(cookie).toContain("HttpOnly");
  });

  it("同じクッキーで来たら、クッキーを発行し直さない", async () => {
    const first = await app.request("/api/products");
    const cookie = (first.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
    const second = await app.request("/api/products", { headers: { cookie } });
    expect(second.headers.get("set-cookie")).toBeNull();
  });

  it("知らない識別子なら、新しく発行する", async () => {
    const res = await app.request("/api/products", {
      headers: { cookie: "sc_session=unknown" },
    });
    expect(res.headers.get("set-cookie")).toMatch(/^sc_session=/);
  });

  it("カテゴリは複数渡せる", async () => {
    const res = await app.request("/api/products?category=light&category=map");
    const body = (await res.json()) as { total: number };
    expect(body.total).toBe(12);
  });

  it("おかしな条件には400を返す", async () => {
    const res = await app.request("/api/products?sort=random");
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_request" });
  });

  it("下限が上限より大きいと400を返し、理由を伝える", async () => {
    const res = await app.request("/api/products?minPrice=5000&maxPrice=1000");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "invalid_request",
      message: "価格の下限は上限以下にしてください",
    });
  });

  it("GET /api/products/:id は1点を返す", async () => {
    const res = await app.request("/api/products/7");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      id: 7,
      name: "寝袋",
      price: 5000,
      categoryName: "野営",
    });
  });

  it.each(["/api/products/31", "/api/products/abc", "/api/products/1.5"])(
    "ない商品には404を返す（%s）",
    async (path) => {
      const res = await app.request(path);
      expect(res.status).toBe(404);
    },
  );

  it("GET /api/categories は5つのカテゴリを返す", async () => {
    const res = await app.request("/api/categories");
    const body = (await res.json()) as { items: unknown[] };
    expect(body.items).toHaveLength(5);
  });
});

describe("版の名前はブラウザに届かない", () => {
  const paths = [
    "/api/health",
    "/api/categories",
    "/api/products",
    "/api/products?minPrice=1000&maxPrice=5000&inStock=true&sort=price_desc",
    "/api/products/7",
    "/api/products/999",
    "/api/nope",
    "/",
  ];

  it.each(SERVER_VARIANTS)(
    "%s で起動しても、応答の本文とヘッダーに版の名前が出ない",
    async (variant) => {
      const app = createApp({ screenDir, variant });
      for (const path of paths) {
        const res = await app.request(path);
        const text = (await res.text()) + JSON.stringify([...res.headers]);
        expect(text).not.toContain(variant);
        expect(text).not.toMatch(/variant/i);
      }
    },
  );
});
