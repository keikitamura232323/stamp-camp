import { defineConfig, devices } from "@playwright/test";

// q11 で CI から流すテストの設定。練習用ショップは webServer が起動するので、
// ワークフローではショップの起動を考えなくてよい。
// （採点CLIの4つの軸の採点では、この設定は使いません。CI で流すときと、手元で試すときだけ使います）

const PORT = 5190;

export default defineConfig({
  testDir: "./tests",
  // CI に test.only が残っていたら、ほかのテストが流れないまま緑になるので、止める
  forbidOnly: !!process.env.CI,
  // レポートは、この設定ファイルの隣の playwright-report に出す（ワークフローで残す場所）
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node ../../../server/src/main.ts",
    url: `http://127.0.0.1:${PORT}/`,
    env: { STAMP_PORT: String(PORT) },
    reuseExistingServer: !process.env.CI,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
