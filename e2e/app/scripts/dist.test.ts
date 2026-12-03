import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SCREEN_VARIANTS, SERVER_VARIANTS } from "../../server/src/variant.ts";

// コミットしたビルド済みの画面（e2e/app/dist）を調べる。
// 版の名前がブラウザに届かないこと（docs/prep/02 の「切り替え方」）を確かめる。
const distDir = fileURLToPath(new URL("../dist", import.meta.url));
const variants = ["normal", ...SCREEN_VARIANTS];

function readAll(dir: string): string {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => readFileSync(join(e.parentPath, e.name), "utf8"))
    .join("\n");
}

describe("ビルド済みの画面", () => {
  it("正常版と、画面側の壊した版がそろっている", () => {
    expect(readdirSync(distDir).sort()).toEqual([...variants].sort());
  });

  it.each(variants)("%s のファイルに、版の名前や切り替えの仕組みが残っていない", (variant) => {
    const text = readAll(join(distDir, variant));
    for (const name of [...SCREEN_VARIANTS, ...SERVER_VARIANTS]) {
      expect(text).not.toContain(name);
    }
    expect(text).not.toContain("SCREEN_VARIANT");
  });

  it.each(SCREEN_VARIANTS)("%s は正常版と中身が違う（壊れ方が焼き込まれている）", (variant) => {
    expect(readAll(join(distDir, variant))).not.toBe(readAll(join(distDir, "normal")));
  });
});
