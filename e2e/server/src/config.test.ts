import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.ts";

describe("loadConfig", () => {
  it("何も渡さなければ、正常版・普通の遅れの幅で起動する", () => {
    expect(loadConfig({})).toEqual({
      port: 5170,
      variant: "normal",
      screenVariant: "normal",
      latencyMinMs: 200,
      latencyMaxMs: 800,
      seed: 1,
    });
  });

  it("壊した版と遅れの幅・種を環境変数で選べる", () => {
    const config = loadConfig({
      STAMP_VARIANT: "search-03",
      STAMP_LATENCY_MIN_MS: "50",
      STAMP_LATENCY_MAX_MS: "1500",
      STAMP_SEED: "42",
      STAMP_SCREEN_VARIANT: "cart-01",
    });
    expect(config).toMatchObject({
      variant: "search-03",
      latencyMinMs: 50,
      latencyMaxMs: 1500,
      seed: 42,
      screenVariant: "cart-01",
    });
  });

  it.each([
    { STAMP_PORT: "70000" },
    { STAMP_VARIANT: "cart-01" }, // 画面側の版は、サーバーの版としては選べない
    { STAMP_SCREEN_VARIANT: "search-03" }, // その逆も選べない
    { STAMP_VARIANT: "nonexistent" },
    { STAMP_LATENCY_MIN_MS: "900", STAMP_LATENCY_MAX_MS: "800" },
  ])("おかしな設定は起動時にはじく（%o）", (env) => {
    expect(() => loadConfig(env)).toThrow();
  });
});
