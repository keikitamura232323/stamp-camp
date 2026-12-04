import { describe, expect, it } from "vitest";
import { parseReport } from "./playwright-run.ts";

describe("Playwright のJSONレポートの読み取り", () => {
  it("ファイルと describe とテスト名でキーを作り、passed だけを通ったとする", () => {
    const outcome = parseReport({
      suites: [
        {
          title: "cart.spec.ts",
          file: "cart.spec.ts",
          specs: [
            {
              title: "空のカート",
              file: "cart.spec.ts",
              tests: [{ results: [{ status: "passed" }] }],
            },
          ],
          suites: [
            {
              title: "クーポン",
              file: "cart.spec.ts",
              specs: [
                {
                  title: "10%引き",
                  file: "cart.spec.ts",
                  tests: [{ results: [{ status: "failed" }] }],
                },
                {
                  title: "時間切れ",
                  file: "cart.spec.ts",
                  tests: [{ results: [{ status: "timedOut" }] }],
                },
                {
                  title: "飛ばした",
                  file: "cart.spec.ts",
                  tests: [{ results: [{ status: "skipped" }] }],
                },
                { title: "結果なし", file: "cart.spec.ts", tests: [{ results: [] }] },
              ],
            },
          ],
        },
      ],
    });
    expect([...outcome]).toEqual([
      ["cart.spec.ts › 空のカート", true],
      ["cart.spec.ts › クーポン › 10%引き", false],
      ["cart.spec.ts › クーポン › 時間切れ", false],
      ["cart.spec.ts › クーポン › 飛ばした", false],
      ["cart.spec.ts › クーポン › 結果なし", false],
    ]);
  });
});
