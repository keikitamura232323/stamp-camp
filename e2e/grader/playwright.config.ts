import { defineConfig } from "@playwright/test";

// こちらの動作確認用（学習者向けの採点ではない）。
// 正常版のショップに加えて、画面側の壊した版のショップも別のポートで起動する。
export const NORMAL_PORT = 5171;
export const SCREEN_VARIANT_PORTS = {
  "cart-01": 5181,
  "cart-02": 5182,
  "error-01": 5183,
} as const;

function shop(port: number, screenVariant: string) {
  return {
    command: "node ../server/src/main.ts",
    env: { STAMP_PORT: String(port), STAMP_SCREEN_VARIANT: screenVariant },
    url: `http://127.0.0.1:${port}/api/health`,
    reuseExistingServer: false,
  };
}

export default defineConfig({
  testDir: "./tests",
  use: { baseURL: `http://127.0.0.1:${NORMAL_PORT}` },
  webServer: [
    shop(NORMAL_PORT, "normal"),
    ...Object.entries(SCREEN_VARIANT_PORTS).map(([variant, port]) => shop(port, variant)),
  ],
});
