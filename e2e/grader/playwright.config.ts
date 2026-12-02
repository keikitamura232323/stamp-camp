import { defineConfig } from "@playwright/test";

// 骨組みの確認用：正常版の画面とAPIサーバーを起動し、表示できることだけを確かめる。
const port = 5171;

export default defineConfig({
  testDir: "./tests",
  use: { baseURL: `http://127.0.0.1:${port}` },
  webServer: {
    command: "node ../server/src/main.ts",
    env: { STAMP_PORT: String(port) },
    url: `http://127.0.0.1:${port}/api/health`,
    reuseExistingServer: false,
  },
});
