import { defineConfig } from "@playwright/test";
import { SCREEN_VARIANTS, SERVER_VARIANTS } from "../server/src/variant.ts";

// こちらの動作確認用（学習者向けの採点ではない）。
// 正常版のショップに加えて、壊した版のショップも別のポートで起動する。
// 画面の版ならビルド済みの画面を、サーバーの版なら起動時の設定を選ぶ（checkout-01 は両方）。
export const NORMAL_PORT = 5171;
export const VARIANT_PORTS = {
  "cart-01": 5181,
  "cart-02": 5182,
  "error-01": 5183,
  "checkout-05": 5184,
  "price-01": 5191,
  "price-02": 5192,
  "price-04": 5193,
  "checkout-03": 5194,
  "checkout-01": 5195,
  "orders-03": 5185,
  "orders-02": 5196,
} as const;

export type ShopVariant = keyof typeof VARIANT_PORTS;

function variantEnv(variant: string): Record<string, string> {
  return {
    ...((SCREEN_VARIANTS as readonly string[]).includes(variant)
      ? { STAMP_SCREEN_VARIANT: variant }
      : {}),
    ...((SERVER_VARIANTS as readonly string[]).includes(variant) ? { STAMP_VARIANT: variant } : {}),
  };
}

function shop(port: number, env: Record<string, string>) {
  return {
    command: "node ../server/src/main.ts",
    env: { STAMP_PORT: String(port), ...env },
    url: `http://127.0.0.1:${port}/api/health`,
    reuseExistingServer: false,
  };
}

export default defineConfig({
  testDir: "./tests",
  use: { baseURL: `http://127.0.0.1:${NORMAL_PORT}` },
  webServer: [
    shop(NORMAL_PORT, {}),
    ...Object.entries(VARIANT_PORTS).map(([variant, port]) => shop(port, variantEnv(variant))),
  ],
});
