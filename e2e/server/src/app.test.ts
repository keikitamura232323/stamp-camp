import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.ts";

function makeScreenDir(): string {
  const parent = mkdtempSync(join(tmpdir(), "stamp-camp-"));
  // 画面フォルダの外に置いた、配ってはいけないファイル
  writeFileSync(join(parent, "secret.txt"), "SECRET");
  const dir = join(parent, "screen");
  mkdirSync(dir);
  writeFileSync(join(dir, "index.html"), "<!doctype html><title>shop</title>");
  return dir;
}

function makeFontsDir(): string {
  const parent = mkdtempSync(join(tmpdir(), "stamp-camp-"));
  writeFileSync(join(parent, "secret.txt"), "SECRET");
  const dir = join(parent, "fonts");
  mkdirSync(dir);
  writeFileSync(join(dir, "fonts.css"), "@font-face{}");
  writeFileSync(join(dir, "a.woff2"), "WOFF2");
  return dir;
}

describe("createApp", () => {
  const app = createApp({ screenDir: makeScreenDir() });

  it("/api/health は ok を返す", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("知らない /api/ のURLには、画面ではなく404のJSONを返す", async () => {
    const res = await app.request("/api/unknown");
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: "not_found" });
  });

  it("画面のURLを直接開くと、画面のHTMLを返す", async () => {
    const res = await app.request("/cart");
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("<title>shop</title>");
  });

  it.each(["/../secret.txt", "/%2e%2e/secret.txt", "/..%2fsecret.txt"])(
    "画面フォルダの外のファイルは配らない（%s）",
    async (path) => {
      const res = await app.request(path);
      expect(await res.text()).not.toContain("SECRET");
    },
  );
});

describe("createApp のフォント", () => {
  const app = createApp({ screenDir: makeScreenDir(), fontsDir: makeFontsDir() });

  it("/fonts/ でフォントと読み込み用のCSSを配る", async () => {
    const font = await app.request("/fonts/a.woff2");
    expect(font.status).toBe(200);
    expect(font.headers.get("content-type")).toBe("font/woff2");
    expect(await font.text()).toBe("WOFF2");
    const css = await app.request("/fonts/fonts.css");
    expect(css.status).toBe(200);
    expect(css.headers.get("content-type")).toContain("text/css");
  });

  it("ないフォントには、画面のHTMLではなく404を返す", async () => {
    const res = await app.request("/fonts/none.woff2");
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain("<title>shop</title>");
  });

  it.each(["/fonts/../secret.txt", "/fonts/%2e%2e/secret.txt", "/fonts/..%2fsecret.txt"])(
    "フォントのフォルダの外のファイルは配らない（%s）",
    async (path) => {
      const res = await app.request(path);
      expect(await res.text()).not.toContain("SECRET");
    },
  );
});
