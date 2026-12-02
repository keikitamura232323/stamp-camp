import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.ts";

describe("loadConfig", () => {
  it("何も渡さなければ既定のポートを使う", () => {
    expect(loadConfig({})).toEqual({ port: 5170 });
  });

  it("範囲外のポートは起動時にはじく", () => {
    expect(() => loadConfig({ STAMP_PORT: "70000" })).toThrow();
  });
});
