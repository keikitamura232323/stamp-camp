import { describe, expect, it } from "vitest";
import { gradeCi } from "./ci-grade.ts";
import { CI_CHECK_IDS, inspectWorkflow, type CiCheckId } from "./ci-inspect.ts";

const SHA = "3d3c42e5aac5ba805825da76410c181273ba90b1";

// すべての項目に合格するワークフロー
const GOOD = `name: E2E
on:
  push:
    branches: [main]
  pull_request:
permissions:
  contents: read
jobs:
  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@${SHA} # v7.0.1
        with:
          persist-credentials: false
      - run: npm install -g pnpm@12.23.0
      - run: pnpm install --frozen-lockfile
      - run: pnpm exec playwright install --with-deps chromium
      - run: pnpm exec playwright test
      - uses: actions/upload-artifact@${SHA} # v7.0.2
        if: \${{ !cancelled() }}
        with:
          name: playwright-report
          path: playwright-report
`;

function results(source: string) {
  const r = inspectWorkflow(source);
  if (!r.ok) throw new Error(r.message);
  return r.results;
}

function failing(source: string): CiCheckId[] {
  const r = results(source);
  return CI_CHECK_IDS.filter((id) => !r[id].passed);
}

describe("ワークフローの検査", () => {
  it("基本を押さえたワークフローは、すべて合格", () => {
    expect(failing(GOOD)).toEqual([]);
  });

  it("きっかけ：pull_request がない、main が入っていない", () => {
    expect(failing(GOOD.replace("  pull_request:\n", ""))).toEqual(["triggers"]);
    expect(failing(GOOD.replace("branches: [main]", "branches: [develop]"))).toEqual(["triggers"]);
    // 一覧の書き方と、branches の指定なしは合格
    expect(
      failing(
        GOOD.replace(
          /on:\n {2}push:\n {4}branches: \[main\]\n {2}pull_request:\n/,
          "on: [push, pull_request]\n",
        ),
      ),
    ).toEqual([]);
  });

  it("依存：--frozen-lockfile がない（npm install -g pnpm には反応しない）", () => {
    const r = results(GOOD.replace("pnpm install --frozen-lockfile", "pnpm install"));
    expect(r["frozen-install"]).toMatchObject({ passed: false, line: 17 });
    expect(failing(GOOD.replace("pnpm install --frozen-lockfile", "npm ci"))).toEqual([]);
  });

  it("ブラウザ：入れていない、--with-deps がない", () => {
    expect(
      failing(GOOD.replace("      - run: pnpm exec playwright install --with-deps chromium\n", "")),
    ).toEqual(["install-browsers"]);
    expect(results(GOOD.replace(" --with-deps", ""))["install-browsers"]).toMatchObject({
      passed: false,
      line: 18,
    });
  });

  it("テストを流していない", () => {
    expect(failing(GOOD.replace("      - run: pnpm exec playwright test\n", ""))).toEqual([
      "run-tests",
    ]);
  });

  it("レポート：if: がない、残すものが違う、ステップがない", () => {
    const noIf = results(GOOD.replace("        if: ${{ !cancelled() }}\n", ""))["upload-report"];
    expect(noIf).toMatchObject({ passed: false, line: 20 });
    expect(noIf.reason).toContain("飛ばされ");
    expect(failing(GOOD.replace("path: playwright-report", "path: dist"))).toEqual([
      "upload-report",
    ]);
    expect(failing(GOOD.replace("!cancelled()", "always()"))).toEqual([]);
  });

  it("権限：書かれていない、write-all、書き込みがある", () => {
    expect(failing(GOOD.replace("permissions:\n  contents: read\n", ""))).toEqual([
      "least-permissions",
    ]);
    expect(
      results(GOOD.replace("permissions:\n  contents: read\n", "permissions: write-all\n"))[
        "least-permissions"
      ].reason,
    ).toContain("広すぎ");
    expect(failing(GOOD.replace("contents: read", "contents: write"))).toEqual([
      "least-permissions",
    ]);
    // 仕事ごとに書いてもよい
    expect(
      failing(
        GOOD.replace("permissions:\n  contents: read\n", "").replace(
          "    runs-on: ubuntu-latest\n",
          "    runs-on: ubuntu-latest\n    permissions:\n      contents: read\n",
        ),
      ),
    ).toEqual([]);
  });

  it("Action の固定：タグのままの uses を数える", () => {
    const r = results(GOOD.replaceAll(`@${SHA}`, "@v7"))["pin-actions"];
    expect(r).toMatchObject({ passed: false, line: 13 });
    expect(r.reason).toContain("2か所");
  });

  it("checkout の認証情報", () => {
    expect(
      failing(GOOD.replace("        with:\n          persist-credentials: false\n", "")),
    ).toEqual(["no-persist-credentials"]);
  });

  it("YAML として読めないとき、jobs がないとき", () => {
    const broken = inspectWorkflow("on: [push\njobs:\n");
    expect(broken.ok).toBe(false);
    expect(inspectWorkflow("name: x\non: push\n")).toMatchObject({
      ok: false,
      message: "jobs: が見つかりません",
    });
    expect(inspectWorkflow("")).toMatchObject({ ok: false });
  });
});

describe("CI の問題の採点", () => {
  const quest = {
    ciChecks: {
      required: ["install-browsers", "upload-report"] as CiCheckId[],
      recommended: ["pin-actions"] as CiCheckId[],
    },
  };

  it("必須がすべて合格ならクリア。推奨はクリアに関係しない", () => {
    const g = gradeCi(quest, GOOD.replaceAll(`@${SHA}`, "@v7"));
    expect(g.items.map((i) => [i.id, i.required, i.passed])).toEqual([
      ["install-browsers", true, true],
      ["upload-report", true, true],
      ["pin-actions", false, false],
    ]);
    expect(g.cleared).toBe(true);
  });

  it("必須が1つでも不合格ならクリアしない。読めないときもクリアしない", () => {
    expect(gradeCi(quest, GOOD.replace(" --with-deps", "")).cleared).toBe(false);
    const broken = gradeCi(quest, "jobs: [");
    expect(broken.cleared).toBe(false);
    expect(broken.parseError).toBeDefined();
  });
});
