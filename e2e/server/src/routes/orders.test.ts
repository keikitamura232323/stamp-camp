import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.ts";
import { SERVER_VARIANTS } from "../variant.ts";

const screenDir = mkdtempSync(join(tmpdir(), "stamp-camp-screen-"));
writeFileSync(join(screenDir, "index.html"), "<!doctype html><title>shop</title>");

const shipping = {
  name: "冒険 花子",
  postalCode: "123-4567",
  prefecture: "東京都",
  address: "はじまりの村1-2-3",
  phone: "090-1234-5678",
};

function client(variant?: (typeof SERVER_VARIANTS)[number]) {
  const app = createApp({ screenDir, ...(variant ? { variant } : {}) });
  let cookie = "";
  return async (path: string, body?: unknown) => {
    const res = await app.request(path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "content-type": "application/json", cookie },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0] ?? "";
    return res;
  };
}

describe("注文のAPI", () => {
  it("POST /api/orders は201で注文を返し、そのブラウザの在庫を減らす", async () => {
    const call = client();
    const res = await call("/api/orders", {
      items: [{ productId: 8, quantity: 3 }],
      paymentMethod: "bank",
      shipping,
    });
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ id: "SC-0003", status: "accepted" });
    const product = await call("/api/products/8");
    expect(await product.json()).toMatchObject({ stock: 0 });

    // ほかのブラウザ（識別子）の在庫は減らない
    const other = await client()("/api/products/8");
    expect(await other.json()).toMatchObject({ stock: 3 });
  });

  it("お届け先に誤りがあれば422と欄ごとの理由", async () => {
    const res = await client()("/api/orders", {
      items: [{ productId: 1, quantity: 1 }],
      paymentMethod: "bank",
      shipping: { ...shipping, phone: "" },
    });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({
      error: "invalid_shipping",
      message: "お届け先の入力に誤りがあります",
      fields: { phone: "電話番号を入力してください" },
    });
  });

  it("在庫が足りなければ409", async () => {
    const res = await client()("/api/orders", {
      items: [{ productId: 30, quantity: 2 }],
      paymentMethod: "bank",
      shipping,
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "out_of_stock" });
  });

  it.each([
    ["支払い方法がない", { items: [{ productId: 1, quantity: 1 }], shipping }],
    ["ない商品", { items: [{ productId: 99, quantity: 1 }], paymentMethod: "bank", shipping }],
    ["お届け先がない", { items: [{ productId: 1, quantity: 1 }], paymentMethod: "bank" }],
  ])("おかしな内容には400（%s）", async (_, body) => {
    const res = await client()("/api/orders", body);
    expect(res.status).toBe(400);
  });

  it("一覧・詳細・キャンセル・発送", async () => {
    const call = client();
    await call("/api/orders", {
      items: [{ productId: 8, quantity: 1 }],
      paymentMethod: "bank",
      shipping,
    });
    const list = (await (await call("/api/orders")).json()) as { items: { id: string }[] };
    expect(list.items.map((o) => o.id)).toEqual(["SC-0003", "SC-0002", "SC-0001"]);

    const detail = await call("/api/orders/SC-0003");
    expect(await detail.json()).toMatchObject({ status: "accepted", cancellable: true });
    expect(await (await call("/api/orders/SC-0001")).json()).toMatchObject({
      status: "shipped",
      cancellable: false,
    });
    expect((await call("/api/orders/SC-9999")).status).toBe(404);

    const cancel = await call("/api/orders/SC-0003/cancel", {});
    expect(await cancel.json()).toMatchObject({ status: "cancelled", cancellable: false });
    expect(await (await call("/api/products/8")).json()).toMatchObject({ stock: 3 });

    const again = await call("/api/orders/SC-0003/cancel", {});
    expect(again.status).toBe(409);
    expect(await again.json()).toEqual({
      error: "not_cancellable",
      message: "この注文はキャンセルできません",
    });
  });

  it("店側の「発送する」は、受付済みだけを発送済みにする", async () => {
    const call = client();
    await call("/api/orders", {
      items: [{ productId: 1, quantity: 1 }],
      paymentMethod: "bank",
      shipping,
    });
    const ship = await call("/api/shop/orders/SC-0003/ship", {});
    expect(await ship.json()).toMatchObject({ status: "shipped", cancellable: false });
    const again = await call("/api/shop/orders/SC-0003/ship", {});
    expect(again.status).toBe(409);
    expect((await call("/api/shop/orders/SC-9999/ship", {})).status).toBe(404);
  });

  it("注文は、ほかのブラウザ（識別子）からは見えない", async () => {
    const call = client();
    await call("/api/orders", {
      items: [{ productId: 1, quantity: 1 }],
      paymentMethod: "bank",
      shipping,
    });
    const other = client();
    expect((await other("/api/orders/SC-0003")).status).toBe(404);
  });

  it.each(SERVER_VARIANTS)("%s で起動しても、注文の応答に版の名前が出ない", async (variant) => {
    const call = client(variant);
    for (const body of [
      { items: [{ productId: 4, quantity: 1 }], paymentMethod: "cod", shipping },
      {
        items: [{ productId: 4, quantity: 1 }],
        paymentMethod: "cod",
        shipping: { ...shipping, postalCode: "1" },
      },
    ]) {
      const res = await call("/api/orders", body);
      const text = (await res.text()) + JSON.stringify([...res.headers]);
      expect(text).not.toContain(variant);
      expect(text).not.toMatch(/variant/i);
    }
    for (const [path, body] of [
      ["/api/orders", undefined],
      ["/api/orders/SC-0001", undefined],
      ["/api/orders/SC-0001/cancel", {}],
      ["/api/orders/SC-0003/cancel", {}],
      ["/api/shop/orders/SC-0002/ship", {}],
    ] as const) {
      const res = await call(path, body);
      const text = (await res.text()) + JSON.stringify([...res.headers]);
      expect(text).not.toContain(variant);
      expect(text).not.toMatch(/variant/i);
    }
  });
});
