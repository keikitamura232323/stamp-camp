import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { SCREEN_VARIANTS, type ScreenVariant } from "../server/src/variant.ts";

// 画面側の壊した版は、ビルドするときに焼き込む（docs/prep/04 の論点2）。
// __SCREEN_VARIANT__ は文字列に置き換わり、使わない側の処理と版の名前はビルド後に残らない。
// すべての版をまとめて作るときは scripts/build-all.ts を使う。
const variant = process.env.STAMP_SCREEN_VARIANT ?? "normal";
if (variant !== "normal" && !SCREEN_VARIANTS.includes(variant as ScreenVariant)) {
  throw new Error(`画面の版の名前が正しくありません: ${variant}`);
}

// 開発用サーバー（vite dev）は学習者には使わせない。ビルド結果だけを配る。
export default defineConfig({
  plugins: [react()],
  define: {
    __SCREEN_VARIANT__: JSON.stringify(variant),
  },
  build: {
    outDir: `dist/${variant}`,
    emptyOutDir: true,
  },
  // 開発中だけ使う。APIは手元のAPIサーバー（既定のポート）に回す
  server: {
    host: "127.0.0.1",
    proxy: { "/api": "http://127.0.0.1:5170" },
  },
});
