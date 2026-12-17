import { defineConfig, devices } from "@playwright/test";

// q12 で CI から流すテストの設定。練習用ショップは webServer が起動するので、
// ワークフローではショップの起動を考えなくてよい。
// この設定は直しても直さなくてもかまわない。リトライやトレースは、ワークフローのコマンドでも、ここでも決められる。
// 採点CLIは、ここに書いた retries・failOnFlakyTests・use.trace も読む（両方に書いたときは、コマンドの方が優先）。

const PORT = 5191;

export default defineConfig({
  testDir: "./tests",
  // CI に test.only が残っていたら、ほかのテストが流れないまま緑になるので、止める
  forbidOnly: !!process.env.CI,
  // レポートは、この設定ファイルの隣の playwright-report に出す（ワークフローで残す場所）
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
  },
  webServer: {
    command: "node ../../../server/src/main.ts",
    url: `http://127.0.0.1:${PORT}/`,
    env: { STAMP_PORT: String(PORT) },
    reuseExistingServer: !process.env.CI,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
