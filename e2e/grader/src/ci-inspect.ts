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

function runs(w: Workflow): { step: Step; text: string }[] {
  return w.steps
    .map((step) => ({ step, text: asString(step.value.run) }))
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

function checkUploadReport(w: Workflow): CiCheckResult {
  const uploads = w.steps.filter((s) => usesOf(s).startsWith("actions/upload-artifact@"));
  if (uploads.length === 0) {
    return { passed: false, reason: "actions/upload-artifact のステップが見つかりません" };
  }
  const reports = uploads.filter((s) => {
    const path = isObject(s.value.with) ? asString(s.value.with.path) : "";
    return /playwright-report|test-results/.test(path);
  });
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

const CHECKERS: Record<CiCheckId, (w: Workflow) => CiCheckResult> = {
  triggers: checkTriggers,
  "frozen-install": checkFrozenInstall,
  "install-browsers": checkInstallBrowsers,
  "run-tests": checkRunTests,
  "upload-report": checkUploadReport,
  "least-permissions": checkLeastPermissions,
  "pin-actions": checkPinActions,
  "no-persist-credentials": checkNoPersistCredentials,
};

export function inspectWorkflow(source: string): CiInspection {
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
  const workflow: Workflow = { top, jobs, steps, line: (path) => lineOf(doc, counter, path) };
  const results = Object.fromEntries(
    CI_CHECK_IDS.map((id) => [id, CHECKERS[id](workflow)]),
  ) as Record<CiCheckId, CiCheckResult>;
  return { ok: true, results };
}
