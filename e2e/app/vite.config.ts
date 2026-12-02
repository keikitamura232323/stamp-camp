import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// 開発用サーバー（vite dev）は学習者には使わせない。ビルド結果だけを配る。
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist/normal",
    emptyOutDir: true,
  },
  server: {
    host: "127.0.0.1",
  },
});
