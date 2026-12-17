import type { PlaywrightCiConfig } from "./ci-config.ts";
import { isMap, isSeq, LineCounter, parseDocument, type Document } from "yaml";

// CI の問題で、学習者が書いた GitHub Actions のワークフローを読み、基本を押さえているかを調べる（docs/prep/08）。
// 文字列を検索するのではなく、YAML の構造として読む。動かしてはいないので、分かるのは「書いてあるか」まで。

export const CI_CHECK_IDS = [
  "triggers",
  "frozen-install",
  "install-browsers",
  "run-tests",
  "upload-report",
  "least-permissions",
  "pin-actions",
  "no-persist-credentials",
  "no-swallowed-failure",
  "job-timeout",
  "no-hidden-flaky",
  "keep-trace",
  "cancel-old-runs",
  "report-retention",
] as const;

export type CiCheckId = (typeof CI_CHECK_IDS)[number];

export const CI_CHECKS: Record<CiCheckId, { label: string; hint: string }> = {
  triggers: {
    label: "プルリクエストと main への push で流れる",
    hint: "on: に pull_request と push（branches に main）を書くと、取り込む前と取り込んだ後の両方で確かめられます。",
  },
  "frozen-install": {
    label: "ロックファイルのとおりに依存を入れる",
    hint: "pnpm install --frozen-lockfile（npm なら npm ci）にすると、手元と同じ版で流れ、ロックファイルが古いときは止まります。pnpm は CI では既定でこの動きになりますが、書いておくと意図が伝わり、手元で同じコマンドを流しても同じになります。",
  },
  "install-browsers": {
    label: "ブラウザと、その動作に要るものを入れる",
    hint: "CI の機械にはブラウザがありません。playwright install --with-deps chromium のように、--with-deps を付けて OS の部品も一緒に入れます。",
  },
  "run-tests": {
    label: "テストを流す",
    hint: "playwright test を流すステップを書きます。",
  },
  "upload-report": {
    label: "テストが落ちても、レポートを残す",
    hint: "actions/upload-artifact で playwright-report（か test-results）を残します。if: ${{ !cancelled() }} を付けないと、テストが落ちたとき（一番レポートがほしいとき）に、この手順が飛ばされます。",
  },
  "least-permissions": {
    label: "権限を読み取りだけに絞る",
    hint: "permissions: に contents: read を書きます。テストを流すだけなら書き込みの権限は要りません。権限を書かないと、リポジトリの設定によっては書き込みまで渡ります。",
  },
  "pin-actions": {
    label: "Action をコミット番号で固定する",
    hint: "uses: actions/checkout@v7 のようなタグは、あとから別の中身に付け替えられます。40桁のコミット番号で固定し、版はコメントに書きます（例：@<コミット番号> # v7.0.1）。",
  },
  "no-persist-credentials": {
    label: "checkout の認証情報を残さない",
    hint: "actions/checkout に with: persist-credentials: false を付けると、あとのステップにリポジトリへの認証情報が残りません。",
  },
  "no-swallowed-failure": {
    label: "テストが落ちたら、CI も赤くなる",
    hint: "continue-on-error: true や || true を付けると、テストが落ちても緑のままになり、落ちたことに誰も気づけません。失敗は隠さず、原因を追えるようにします。",
  },
  "job-timeout": {
    label: "仕事にタイムアウトを決める",
    hint: "timeout-minutes を書かないと、固まった仕事が最長6時間（360分）動き続けます。ふだんの所要時間に余裕を足した長さ（例：15分）にします。",
  },
  "no-hidden-flaky": {
    label: "リトライで、不安定なテストを隠さない",
    hint: "リトライで通ったテストは「flaky」と数えられますが、それだけでは CI は緑になります。--fail-on-flaky-tests（設定ファイルなら failOnFlakyTests: true）を付けると赤くなり、気づけます。リトライをやめてもかまいません。",
  },
  "keep-trace": {
    label: "落ちたときのトレースを残す",
    hint: "トレースがあると、落ちたときの画面・操作・通信を、あとから手元で1つずつ見られます。playwright test に --trace=retain-on-failure を付けるか、設定ファイルの use に trace を書きます。",
  },
  "cancel-old-runs": {
    label: "同じブランチの古い実行を止める",
    hint: "concurrency: に、group（ブランチごとに分かれるよう github.ref を入れる）と cancel-in-progress: true を書くと、続けて push したときに古い実行が止まり、待ち時間が減ります。",
  },
  "report-retention": {
    label: "レポートを残す日数を決める",
    hint: "actions/upload-artifact の with: に retention-days を書きます。書かないと、リポジトリの既定（ふつう90日）まで残り続けます。",
  },
};

export type CiCheckResult = { passed: boolean; reason: string; line?: number | undefined };

export type CiInspection =
  | { ok: true; results: Record<CiCheckId, CiCheckResult> }
  | { ok: false; message: string; line?: number | undefined };

type Step = { job: string; index: number; value: Record<string, unknown> };

type Workflow = {
  top: Record<string, unknown>;
  jobs: [string, Record<string, unknown>][];
  steps: Step[];
  line: (path: (string | number)[]) => number | undefined;
  // 学習者の Playwright の設定。渡されなければ、ワークフローのコマンドだけで判断する
  config: PlaywrightCiConfig | undefined;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function lineOf(
  doc: Document,
  counter: LineCounter,
  path: (string | number)[],
): number | undefined {
  const node = doc.getIn(path, true) as { range?: [number, number, number] } | undefined;
  if (node?.range === undefined) {
    // 値が空のキーなど、場所を持たないときは、1つ上の場所を返す
    return path.length > 0 ? lineOf(doc, counter, path.slice(0, -1)) : undefined;
  }
  return counter.linePos(node.range[0]).line;
}

// シェルのコメントを除く（コメントにした手順を「書いてある」と数えないため）
function withoutComments(script: string): string {
  return script.replace(/(^|\s)#[^\n]*/g, "$1").trim();
}

function runs(w: Workflow): { step: Step; text: string }[] {
  return w.steps
    .map((step) => ({ step, text: withoutComments(asString(step.value.run)) }))
    .filter((r) => r.text !== "");
}

function usesOf(step: Step): string {
  return asString(step.value.uses);
}

function stepLine(w: Workflow, step: Step, key?: string): number | undefined {
  const path: (string | number)[] = ["jobs", step.job, "steps", step.index];
  return w.line(key === undefined ? path : [...path, key]);
}

// --- チェック項目 ---

function checkTriggers(w: Workflow): CiCheckResult {
  const on = w.top.on;
  const events: Record<string, unknown> = {};
  if (typeof on === "string") events[on] = null;
  else if (Array.isArray(on)) for (const e of on) events[asString(e)] = null;
  else if (isObject(on)) Object.assign(events, on);
  const line = w.line(["on"]);

  if (!("pull_request" in events)) {
    return {
      passed: false,
      reason: "pull_request で流れません（取り込む前に確かめられない）",
      line,
    };
  }
  if (!("push" in events)) {
    return {
      passed: false,
      reason: "push で流れません（main に取り込んだ後に確かめられない）",
      line,
    };
  }
  const push = events.push;
  if (isObject(push)) {
    const branches = push.branches;
    const ignored = push["branches-ignore"];
    if (Array.isArray(ignored) && ignored.includes("main")) {
      return { passed: false, reason: "push の branches-ignore に main が入っています", line };
    }
    if (
      Array.isArray(branches) &&
      !branches.some((b) => ["main", "*", "**"].includes(asString(b)))
    ) {
      return { passed: false, reason: "push の branches に main が入っていません", line };
    }
  }
  return { passed: true, reason: "pull_request と push で流れます", line };
}

function checkFrozenInstall(w: Workflow): CiCheckResult {
  const all = runs(w);
  const frozen = all.find(
    (r) =>
      /\bpnpm\s+(install|i)\b[^\n]*--frozen-lockfile\b(?!=false)/.test(r.text) ||
      /\bnpm\s+ci\b/.test(r.text),
  );
  if (frozen !== undefined) {
    return {
      passed: true,
      reason: "ロックファイルのとおりに入れています",
      line: stepLine(w, frozen.step, "run"),
    };
  }
  const loose = all.find((r) => /\bpnpm\s+(install|i)\b(?![^\n]*\s-g\b)/.test(r.text));
  if (loose !== undefined) {
    return {
      passed: false,
      reason: "pnpm install に --frozen-lockfile が付いていません",
      line: stepLine(w, loose.step, "run"),
    };
  }
  return { passed: false, reason: "依存を入れるステップが見つかりません" };
}

function checkInstallBrowsers(w: Workflow): CiCheckResult {
  const all = runs(w);
  const install = all.find((r) => /\bplaywright\s+install\b(?!-deps)/.test(r.text));
  if (install === undefined) {
    return {
      passed: false,
      reason: "playwright install のステップが見つかりません（CI の機械にはブラウザがない）",
    };
  }
  const line = stepLine(w, install.step, "run");
  const withDeps =
    /--with-deps\b/.test(install.text) ||
    all.some((r) => /\bplaywright\s+install-deps\b/.test(r.text));
  return withDeps
    ? { passed: true, reason: "ブラウザと OS の部品を入れています", line }
    : { passed: false, reason: "playwright install に --with-deps が付いていません", line };
}

function checkRunTests(w: Workflow): CiCheckResult {
  const run = runs(w).find((r) => /\bplaywright\s+test\b/.test(r.text));
  return run === undefined
    ? { passed: false, reason: "playwright test を流すステップが見つかりません" }
    : { passed: true, reason: "テストを流しています", line: stepLine(w, run.step, "run") };
}

function uploadSteps(w: Workflow): Step[] {
  return w.steps.filter((s) => usesOf(s).startsWith("actions/upload-artifact@"));
}

// Playwright のレポートか、テストの記録を残すステップ
function reportUploads(w: Workflow): Step[] {
  return uploadSteps(w).filter((s) => {
    const path = isObject(s.value.with) ? asString(s.value.with.path) : "";
    return /playwright-report|test-results/.test(path);
  });
}

function checkUploadReport(w: Workflow): CiCheckResult {
  const uploads = uploadSteps(w);
  if (uploads.length === 0) {
    return { passed: false, reason: "actions/upload-artifact のステップが見つかりません" };
  }
  const reports = reportUploads(w);
  const first = reports[0] ?? uploads[0];
  if (reports.length === 0 || first === undefined) {
    return {
      passed: false,
      reason: "残すものに playwright-report も test-results も入っていません",
      line: first === undefined ? undefined : stepLine(w, first),
    };
  }
  const kept = reports.find((s) =>
    /!\s*cancelled\(\)|always\(\)|failure\(\)/.test(asString(s.value.if)),
  );
  return kept === undefined
    ? {
        passed: false,
        reason: "if: がないので、テストが落ちるとこの手順は飛ばされます",
        line: stepLine(w, first),
      }
    : { passed: true, reason: "テストが落ちてもレポートを残します", line: stepLine(w, kept, "if") };
}

function readOnly(permissions: unknown): { ok: boolean; why: string } {
  if (permissions === undefined) return { ok: false, why: "permissions が書かれていません" };
  if (typeof permissions === "string") {
    return {
      ok: false,
      why: `permissions: ${permissions} は広すぎます（contents: read のように必要なものだけ）`,
    };
  }
  if (!isObject(permissions)) return { ok: false, why: "permissions の書き方が読めません" };
  const writes = Object.entries(permissions).filter(([, v]) => v === "write");
  if (writes.length > 0) {
    return { ok: false, why: `書き込みの権限があります（${writes.map(([k]) => k).join("、")}）` };
  }
  return { ok: true, why: "" };
}

function checkLeastPermissions(w: Workflow): CiCheckResult {
  const top = w.top.permissions;
  for (const [name, job] of w.jobs) {
    const effective = job.permissions ?? top;
    const r = readOnly(effective);
    if (!r.ok) {
      const line =
        job.permissions !== undefined
          ? w.line(["jobs", name, "permissions"])
          : w.line(top === undefined ? ["jobs", name] : ["permissions"]);
      return { passed: false, reason: r.why, line };
    }
  }
  return { passed: true, reason: "読み取りだけに絞っています", line: w.line(["permissions"]) };
}

function checkPinActions(w: Workflow): CiCheckResult {
  const used = w.steps.filter((s) => {
    const uses = usesOf(s);
    return uses !== "" && !uses.startsWith("./") && !uses.startsWith("docker://");
  });
  const loose = used.filter((s) => !/@[0-9a-f]{40}$/.test(usesOf(s)));
  const first = loose[0];
  if (first !== undefined) {
    return {
      passed: false,
      reason: `${loose.length}か所がコミット番号で固定されていません（${usesOf(first)} など）`,
      line: stepLine(w, first, "uses"),
    };
  }
  return {
    passed: true,
    reason: used.length === 0 ? "Action を使っていません" : "すべてコミット番号で固定しています",
  };
}

function checkNoPersistCredentials(w: Workflow): CiCheckResult {
  const checkouts = w.steps.filter((s) => usesOf(s).startsWith("actions/checkout@"));
  const open = checkouts.find((s) => {
    const value = isObject(s.value.with) ? s.value.with["persist-credentials"] : undefined;
    return value !== false && value !== "false";
  });
  if (open !== undefined) {
    return {
      passed: false,
      reason: "actions/checkout に persist-credentials: false がありません",
      line: stepLine(w, open),
    };
  }
  return {
    passed: true,
    reason: checkouts.length === 0 ? "checkout を使っていません" : "認証情報を残しません",
  };
}

// playwright test を流すコマンド（行末の \ でつないだ行は、1つのコマンドにまとめる）
function testCommands(w: Workflow): { step: Step; command: string }[] {
  return runs(w).flatMap(({ step, text }) =>
    text
      .replace(/\\\n/g, " ")
      .split("\n")
      .filter((line) => /\bplaywright\s+test\b/.test(line))
      .map((command) => ({ step, command })),
  );
}

const NO_TEST: CiCheckResult = {
  passed: false,
  reason: "playwright test を流すステップが見つかりません",
};

// コマンドの --name 値 / --name=値。コマンドの指定は、設定ファイルより優先される
function option(command: string, name: string): string | undefined {
  return new RegExp(`--${name}(?:=|\\s+)["']?([\\w-]+)`).exec(command)?.[1];
}

function checkNoSwallowedFailure(w: Workflow): CiCheckResult {
  const tests = testCommands(w);
  if (tests.length === 0) return NO_TEST;
  // false と書いてあるとき以外は、失敗を見逃す設定とみなす（式は、条件しだいで見逃すため）
  const ignores = (v: unknown) => v !== undefined && v !== false && v !== "false";
  for (const { step, command } of tests) {
    const job = w.top.jobs as Record<string, Record<string, unknown>>;
    if (ignores(job[step.job]?.["continue-on-error"])) {
      return {
        passed: false,
        reason: "仕事に continue-on-error が付いているので、テストが落ちても緑になります",
        line: w.line(["jobs", step.job, "continue-on-error"]),
      };
    }
    if (ignores(step.value["continue-on-error"])) {
      return {
        passed: false,
        reason: "テストのステップに continue-on-error が付いているので、落ちても緑になります",
        line: stepLine(w, step, "continue-on-error"),
      };
    }
    if (/\|\|/.test(command)) {
      return {
        passed: false,
        reason: "テストのコマンドの後ろに || があるので、落ちても緑になることがあります",
        line: stepLine(w, step, "run"),
      };
    }
  }
  return { passed: true, reason: "テストの失敗が、そのまま CI の結果になります" };
}

// GitHub Actions の既定の上限（分）
const DEFAULT_TIMEOUT = 360;

function checkJobTimeout(w: Workflow): CiCheckResult {
  for (const [name, job] of w.jobs) {
    // 別のワークフローを呼ぶ仕事には、timeout-minutes を書けない
    if (job.uses !== undefined) continue;
    const value = job["timeout-minutes"];
    if (value === undefined) {
      return {
        passed: false,
        reason: `仕事 ${name} に timeout-minutes がありません`,
        line: w.line(["jobs", name]),
      };
    }
    const isExpression = typeof value === "string" && value.includes("${{");
    const minutes = Number(value);
    if (!isExpression && !(minutes > 0 && minutes < DEFAULT_TIMEOUT)) {
      return {
        passed: false,
        reason: `仕事 ${name} の timeout-minutes（${String(value)}）が、既定の${DEFAULT_TIMEOUT}分より短い分数になっていません`,
        line: w.line(["jobs", name, "timeout-minutes"]),
      };
    }
  }
  return { passed: true, reason: "すべての仕事に上限があります" };
}

// CI でのリトライの回数。コマンド、設定ファイル、既定（0）の順に見る
function retriesOf(w: Workflow, command: string): number | "unknown" {
  const flag = option(command, "retries");
  if (flag !== undefined) return /^\d+$/.test(flag) ? Number(flag) : "unknown";
  return w.config?.retries ?? 0;
}

function checkNoHiddenFlaky(w: Workflow): CiCheckResult {
  const tests = testCommands(w);
  if (tests.length === 0) return NO_TEST;
  let guarded = false;
  for (const { step, command } of tests) {
    if (/--fail-on-flaky-tests\b/.test(command) || w.config?.failOnFlakyTests === true) {
      guarded = true;
      continue;
    }
    const retries = retriesOf(w, command);
    if (retries === 0) continue;
    const line = stepLine(w, step, "run");
    return retries === "unknown"
      ? {
          passed: false,
          reason:
            "リトライの回数を読み取れません（数字か、process.env.CI ? 1 : 0 の形で書いてください）",
          line,
        }
      : {
          passed: false,
          reason: `${retries}回までリトライし、通れば緑になるので、不安定なテストに気づけません`,
          line,
        };
  }
  return {
    passed: true,
    reason: guarded ? "不安定なテストがあれば赤くなります" : "リトライしないので、隠れません",
  };
}

const TRACE_WITHOUT_RETRY = [
  "on",
  "retain-on-failure",
  "retain-on-first-failure",
  "retain-on-failure-and-retries",
];
const TRACE_ON_RETRY = ["on-first-retry", "on-all-retries"];

function checkKeepTrace(w: Workflow): CiCheckResult {
  const tests = testCommands(w);
  if (tests.length === 0) return NO_TEST;
  for (const { step, command } of tests) {
    const line = stepLine(w, step, "run");
    const trace = option(command, "trace") ?? w.config?.trace ?? "off";
    if (TRACE_WITHOUT_RETRY.includes(trace)) continue;
    if (TRACE_ON_RETRY.includes(trace)) {
      const retries = retriesOf(w, command);
      if (retries !== "unknown" && retries > 0) continue;
      return {
        passed: false,
        reason: `トレースが ${trace} ですが、リトライしないので、1つも残りません`,
        line,
      };
    }
    return {
      passed: false,
      reason:
        trace === "off"
          ? "トレースを取っていません（既定は off）"
          : `トレースの設定（${trace}）を読み取れません`,
      line,
    };
  }
  return { passed: true, reason: "落ちたときのトレースが残ります" };
}

function checkCancelOldRuns(w: Workflow): CiCheckResult {
  const places: { value: unknown; path: string[] }[] = [
    { value: w.top.concurrency, path: ["concurrency"] },
    ...w.jobs.map(([name, job]) => ({
      value: job.concurrency,
      path: ["jobs", name, "concurrency"],
    })),
  ].filter((p) => p.value !== undefined);
  const first = places[0];
  if (first === undefined) return { passed: false, reason: "concurrency が書かれていません" };
  const line = w.line(first.path);
  const cancel = isObject(first.value) ? first.value["cancel-in-progress"] : undefined;
  if (cancel === undefined || cancel === false || cancel === "false") {
    return {
      passed: false,
      reason: "cancel-in-progress: true がないので、古い実行は止まりません",
      line,
    };
  }
  const group = isObject(first.value) ? asString(first.value.group) : "";
  if (!/github\.(ref|ref_name|head_ref)\b|github\.event\.pull_request\.number/.test(group)) {
    return {
      passed: false,
      reason: "group がブランチごとに分かれていないので、ほかのブランチの実行まで止めます",
      line,
    };
  }
  return { passed: true, reason: "同じブランチの古い実行を止めます", line };
}

function checkReportRetention(w: Workflow): CiCheckResult {
  const uploads = reportUploads(w);
  const first = uploads[0];
  if (first === undefined)
    return { passed: false, reason: "レポートを残すステップが見つかりません" };
  const open = uploads.find((s) => {
    const value = isObject(s.value.with) ? s.value.with["retention-days"] : undefined;
    return !(Number(value) > 0);
  });
  return open === undefined
    ? { passed: true, reason: "残す日数を決めています", line: stepLine(w, first) }
    : { passed: false, reason: "retention-days が書かれていません", line: stepLine(w, open) };
}

const CHECKERS: Record<CiCheckId, (w: Workflow) => CiCheckResult> = {
  triggers: checkTriggers,
  "frozen-install": checkFrozenInstall,
  "install-browsers": checkInstallBrowsers,
  "run-tests": checkRunTests,
  "upload-report": checkUploadReport,
  "least-permissions": checkLeastPermissions,
  "pin-actions": checkPinActions,
  "no-persist-credentials": checkNoPersistCredentials,
  "no-swallowed-failure": checkNoSwallowedFailure,
  "job-timeout": checkJobTimeout,
  "no-hidden-flaky": checkNoHiddenFlaky,
  "keep-trace": checkKeepTrace,
  "cancel-old-runs": checkCancelOldRuns,
  "report-retention": checkReportRetention,
};

export function inspectWorkflow(source: string, config?: PlaywrightCiConfig): CiInspection {
  const counter = new LineCounter();
  // GitHub Actions と同じく、YAML 1.2 として読む（on: が true にならない）
  const doc = parseDocument(source, { lineCounter: counter, prettyErrors: true });
  const error = doc.errors[0];
  if (error !== undefined) {
    return {
      ok: false,
      message: `YAML として読めません：${error.message.split("\n")[0] ?? ""}`,
      line: error.linePos?.[0].line,
    };
  }
  if (!isMap(doc.contents))
    return { ok: false, message: "ワークフローの中身が空か、読めない形です" };
  const top = doc.toJS() as Record<string, unknown>;
  const jobsNode = doc.get("jobs");
  if (!isMap(jobsNode) || !isObject(top.jobs) || Object.keys(top.jobs).length === 0) {
    return { ok: false, message: "jobs: が見つかりません", line: lineOf(doc, counter, ["jobs"]) };
  }
  const jobs = Object.entries(top.jobs).filter((e): e is [string, Record<string, unknown>] =>
    isObject(e[1]),
  );
  const steps: Step[] = [];
  for (const [job, value] of jobs) {
    const list = doc.getIn(["jobs", job, "steps"]);
    if (!isSeq(list) || !Array.isArray(value.steps)) continue;
    value.steps.forEach((step, index) => {
      if (isObject(step)) steps.push({ job, index, value: step });
    });
  }
  const workflow: Workflow = {
    top,
    jobs,
    steps,
    line: (path) => lineOf(doc, counter, path),
    config,
  };
  const results = Object.fromEntries(
    CI_CHECK_IDS.map((id) => [id, CHECKERS[id](workflow)]),
  ) as Record<CiCheckId, CiCheckResult>;
  return { ok: true, results };
}
