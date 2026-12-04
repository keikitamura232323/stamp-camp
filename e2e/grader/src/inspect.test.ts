import { describe, expect, it } from "vitest";
import { inspectSource, type RuleId } from "./inspect.ts";

const rules = (code: string, file = "a.spec.ts"): RuleId[] =>
  [...new Set(inspectSource(file, code).map((f) => f.rule))].sort();

describe("壊れにくい書き方の検査", () => {
  it("ロールとテスト用IDで探し、ロケーターのまま確かめるテストは、何も見つからない", () => {
    const code = `
      import { expect, test } from "@playwright/test";
      test("バッジ", async ({ page }) => {
        await page.goto("/items/7");
        await page.getByRole("button", { name: "カートに追加" }).click();
        await expect(page.getByTestId("cart-badge")).toHaveText("1");
        await expect(page.locator('[data-testid="cart-badge"]')).toBeVisible();
        await expect(page.locator("role=button")).toBeVisible();
      });`;
    expect(rules(code)).toEqual([]);
  });

  it("固定の待ち時間を見つける（waitForTimeout と setTimeout）", () => {
    expect(
      rules(
        `test("a", async ({ page }) => { await page.waitForTimeout(500); expect(1).toBe(1); });`,
      ),
    ).toEqual(["fixed-wait"]);
    expect(
      rules(
        `test("a", async () => { await new Promise((r) => setTimeout(r, 300)); expect(1).toBe(1); });`,
      ),
    ).toEqual(["fixed-wait"]);
  });

  it("CSS と XPath の locator を見つける", () => {
    expect(rules(`const a = page.locator("div.card > span");`, "p.ts")).toEqual([
      "css-xpath-locator",
    ]);
    expect(rules(`const a = page.locator("//button[1]");`, "p.ts")).toEqual(["css-xpath-locator"]);
    expect(rules("const a = page.locator(`#total`);", "p.ts")).toEqual(["css-xpath-locator"]);
  });

  it("値を取り出してから比べる確かめ方を見つける", () => {
    expect(
      rules(`test("a", async () => { expect(await total.textContent()).toBe("1円"); });`),
    ).toEqual(["non-retrying-assertion"]);
    expect(rules(`test("a", async () => { expect(await rows.count()).toBe(2); });`)).toEqual([
      "non-retrying-assertion",
    ]);
  });

  it("force: true、古いAPI、test.only を見つける", () => {
    expect(
      rules(`test("a", async () => { await b.click({ force: true }); expect(1).toBe(1); });`),
    ).toEqual(["force-action"]);
    expect(
      rules(`test("a", async ({ page }) => { await page.$(".x"); expect(1).toBe(1); });`),
    ).toEqual(["legacy-api"]);
    expect(
      rules(
        `test("a", async ({ page }) => { await page.waitForSelector("text=OK"); expect(1).toBe(1); });`,
      ),
    ).toEqual(["legacy-api"]);
    expect(rules(`test.only("a", async () => { expect(1).toBe(1); });`)).toEqual(["test-only"]);
    expect(rules(`test.describe.only("a", () => {});`)).toEqual(["test-only"]);
  });

  it("何も確かめていないテストを見つける。同じファイルの確かめ用の関数を呼んでいれば数えない", () => {
    expect(rules(`test("a", async ({ page }) => { await page.goto("/"); });`)).toEqual([
      "no-assertion",
    ]);
    const helper = `
      async function badgeIs(page, n) { await expect(page.getByTestId("cart-badge")).toHaveText(n); }
      const totalIs = async (page, t) => { await expect(page.getByTestId("summary-total")).toHaveText(t); };
      test("a", async ({ page }) => { await badgeIs(page, "1"); });
      test("b", async ({ page }) => { await totalIs(page, "1円"); });`;
    expect(rules(helper)).toEqual([]);
  });

  it("ページオブジェクトのファイル（.spec でない）では、アサーションのなさを数えない", () => {
    expect(rules(`test("a", async () => {});`, "pages/cart.ts")).toEqual([]);
  });

  it("画面のファイル名から版を見分ける書き方を見つける", () => {
    expect(
      rules(`const s = await page.locator("script[src]").getAttribute("src");`, "p.ts"),
    ).toContain("asset-fingerprint");
    expect(rules(`if (url.includes("/assets/")) {}`, "p.ts")).toEqual(["asset-fingerprint"]);
    expect(rules(`expect(url).toMatch(/index-[\\w]+\\.js/);`, "p.ts")).toEqual([
      "asset-fingerprint",
    ]);
    expect(rules(`await page.evaluate(() => document.scripts.length);`, "p.ts")).toEqual([
      "asset-fingerprint",
    ]);
  });

  it("コメントの中の言葉には反応しない", () => {
    const code = `
      // page.waitForTimeout(500) は使わない。/assets/ も読まない
      /* page.locator("div.card") */
      test("a", async ({ page }) => { await expect(page.getByRole("heading")).toBeVisible(); });`;
    expect(rules(code)).toEqual([]);
  });

  it("見つけた場所の行番号を返す", () => {
    const findings = inspectSource(
      "a.spec.ts",
      `test("a", async ({ page }) => {\n  expect(1).toBe(1);\n  await page.waitForTimeout(1);\n});`,
    );
    expect(findings).toEqual([{ rule: "fixed-wait", file: "a.spec.ts", line: 3 }]);
  });
});
