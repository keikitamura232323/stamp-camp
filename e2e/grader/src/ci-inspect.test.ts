import { describe, expect, it } from "vitest";
import { readPlaywrightConfig } from "./ci-config.ts";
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
      - run: pnpm exec playwright test --trace=retain-on-failure
      - uses: actions/upload-artifact@${SHA} # v7.0.2
        if: \${{ !cancelled() }}
        with:
          name: playwright-report
          path: playwright-report
          retention-days: 14
concurrency:
  group: \${{ github.workflow }}-\${{ github.ref }}
  cancel-in-progress: true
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
    expect(
      failing(
        GOOD.replace("      - run: pnpm exec playwright test --trace=retain-on-failure\n", ""),
      ),
    ).toEqual(["run-tests", "no-swallowed-failure", "no-hidden-flaky", "keep-trace"]);
  });

  it("レポート：if: がない、残すものが違う、ステップがない", () => {
    const noIf = results(GOOD.replace("        if: ${{ !cancelled() }}\n", ""))["upload-report"];
    expect(noIf).toMatchObject({ passed: false, line: 20 });
    expect(noIf.reason).toContain("飛ばされ");
    expect(failing(GOOD.replace("path: playwright-report", "path: dist"))).toEqual([
      "upload-report",
      "report-retention",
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

  it("コメントにした手順は、書いてあると数えない", () => {
    expect(
      failing(
        GOOD.replace(
          "      - run: pnpm exec playwright install --with-deps chromium\n",
          "      - run: |\n          echo start\n          # pnpm exec playwright install --with-deps chromium\n",
        ),
      ),
    ).toEqual(["install-browsers"]);
  });

  it("失敗の見逃し：continue-on-error（ステップ、仕事）と ||", () => {
    const test = "      - run: pnpm exec playwright test --trace=retain-on-failure\n";
    expect(failing(GOOD.replace(test, `${test}        continue-on-error: true\n`))).toEqual([
      "no-swallowed-failure",
    ]);
    expect(failing(GOOD.replace(test, `${test}        continue-on-error: false\n`))).toEqual([]);
    expect(
      failing(
        GOOD.replace("    timeout-minutes", "    continue-on-error: true\n    timeout-minutes"),
      ),
    ).toEqual(["no-swallowed-failure"]);
    expect(failing(GOOD.replace("retain-on-failure", "retain-on-failure || true"))).toEqual([
      "no-swallowed-failure",
    ]);
  });

  it("タイムアウト：ない、既定より長い", () => {
    expect(failing(GOOD.replace("    timeout-minutes: 20\n", ""))).toEqual(["job-timeout"]);
    expect(failing(GOOD.replace("timeout-minutes: 20", "timeout-minutes: 360"))).toEqual([
      "job-timeout",
    ]);
  });

  it("不安定なテスト：リトライだけだと不合格。赤くする指定があれば合格", () => {
    const withFlags = (flags: string) =>
      GOOD.replace("--trace=retain-on-failure", `--trace=retain-on-failure ${flags}`);
    expect(failing(withFlags("--retries=2"))).toEqual(["no-hidden-flaky"]);
    expect(failing(withFlags("--retries 2"))).toEqual(["no-hidden-flaky"]);
    expect(failing(withFlags("--retries=0"))).toEqual([]);
    expect(failing(withFlags("--retries=2 --fail-on-flaky-tests"))).toEqual([]);
    // 行を分けて書いても、1つのコマンドとして読む
    expect(
      failing(
        GOOD.replace(
          "- run: pnpm exec playwright test --trace=retain-on-failure",
          "- run: |\n          pnpm exec playwright test \\\n            --trace=retain-on-failure --retries=2",
        ),
      ),
    ).toEqual(["no-hidden-flaky"]);
  });

  it("トレース：取っていない、リトライしないのに on-first-retry", () => {
    expect(failing(GOOD.replace(" --trace=retain-on-failure", ""))).toEqual(["keep-trace"]);
    const onRetry = GOOD.replace("retain-on-failure", "on-first-retry");
    expect(results(onRetry)["keep-trace"].reason).toContain("1つも残りません");
    expect(
      failing(
        onRetry.replace("on-first-retry", "on-first-retry --retries=1 --fail-on-flaky-tests"),
      ),
    ).toEqual([]);
  });

  it("設定ファイルのリトライとトレースも読み、コマンドを優先する", () => {
    const plain = GOOD.replace(" --trace=retain-on-failure", "");
    const failingWith = (source: string, config: string) => {
      const r = inspectWorkflow(source, readPlaywrightConfig(config));
      if (!r.ok) throw new Error(r.message);
      return CI_CHECK_IDS.filter((id) => !r.results[id].passed);
    };
    const config = (body: string) => `export default defineConfig({ ${body} });`;
    const ciRetry = "retries: process.env.CI ? 2 : 0, use: { trace: 'on-first-retry' }";
    expect(failingWith(plain, config(ciRetry))).toEqual(["no-hidden-flaky"]);
    expect(failingWith(plain, config(`${ciRetry}, failOnFlakyTests: !!process.env.CI`))).toEqual(
      [],
    );
    // コマンドの --retries=0 が勝つので、トレースは残らない
    expect(
      failingWith(plain.replace("playwright test", "playwright test --retries=0"), config(ciRetry)),
    ).toEqual(["keep-trace"]);
    // 読み取れない書き方は、合格にしない
    expect(failingWith(plain, config("retries: count, use: { trace: 'on' }"))).toEqual([
      "no-hidden-flaky",
    ]);
  });

  it("古い実行：concurrency がない、止めない、ブランチごとに分かれていない", () => {
    expect(failing(GOOD.replace(/concurrency:[\s\S]*$/, ""))).toEqual(["cancel-old-runs"]);
    expect(failing(GOOD.replace("  cancel-in-progress: true\n", ""))).toEqual(["cancel-old-runs"]);
    expect(failing(GOOD.replace("-${{ github.ref }}", ""))).toEqual(["cancel-old-runs"]);
  });

  it("レポートを残す日数", () => {
    expect(failing(GOOD.replace("          retention-days: 14\n", ""))).toEqual([
      "report-retention",
    ]);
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
