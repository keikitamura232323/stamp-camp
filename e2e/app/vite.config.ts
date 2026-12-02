import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// 開発用サーバー（vite dev）は学習者には使わせない。ビルド結果だけを配る。
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist/normal",
    emptyOutDir: true,
  },
  // 開発中だけ使う。APIは手元のAPIサーバー（既定のポート）に回す
  server: {
    host: "127.0.0.1",
    proxy: { "/api": "http://127.0.0.1:5170" },
  },
});
