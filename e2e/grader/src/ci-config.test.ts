import { describe, expect, it } from "vitest";
import { readPlaywrightConfig } from "./ci-config.ts";

describe("Playwright の設定の読み取り（CI での値）", () => {
  it("書かれていなければ undefined", () => {
    expect(readPlaywrightConfig("export default defineConfig({});")).toEqual({
      retries: undefined,
      failOnFlakyTests: undefined,
      trace: undefined,
    });
  });

  it("process.env.CI での分岐は、CI の側を読む", () => {
    expect(
      readPlaywrightConfig(`export default defineConfig({
        retries: process.env.CI ? 2 : 0,
        failOnFlakyTests: !!process.env.CI,
        use: { trace: !process.env.CI ? "off" : "on-first-retry" },
      });`),
    ).toEqual({ retries: 2, failOnFlakyTests: true, trace: "on-first-retry" });
  });

  it("defineConfig を使わない形と、trace をオブジェクトで書く形", () => {
    expect(
      readPlaywrightConfig(`export default { retries: 1, use: { trace: { mode: "on" } } };`),
    ).toMatchObject({ retries: 1, trace: "on" });
  });

  it("読み取れない書き方は unknown（コメントの中は読まない）", () => {
    expect(
      readPlaywrightConfig("export default defineConfig({ retries: count /* retries: 0 */ });")
        .retries,
    ).toBe("unknown");
    expect(readPlaywrightConfig("export default config;").trace).toBe("unknown");
  });
});
