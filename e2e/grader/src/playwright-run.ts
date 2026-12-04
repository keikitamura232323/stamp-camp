import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

// 学習者のテストを、採点CLIの設定で1回流す。
// 学習者の playwright.config.ts は使わない（リトライで不安定さを隠したり、baseURL を正常版に向けたりできないようにする）。

const require = createRequire(import.meta.url);
const PLAYWRIGHT_CLI = require.resolve("@playwright/test/cli");

// テスト1件ごとの結果。キーは「ファイル › describe › テスト名」
export type RunOutcome = Map<string, boolean>;

export type RunResult =
  | { ok: true; outcome: RunOutcome }
  // テストを読み込めなかった（文法の誤り、読み込みの失敗など）
  | { ok: false; message: string };

type JsonSuite = {
  title: string;
  file?: string;
  specs?: { title: string; file: string; tests: { results: { status: string }[] }[] }[];
  suites?: JsonSuite[];
};

type JsonReport = { suites: JsonSuite[]; errors?: { message?: string }[] };

// Playwright のJSONレポートから、テスト1件ごとに「通ったか」を取り出す。
// 通ったとみなすのは、結果が "passed" のものだけ（スキップや、失敗を期待する印 test.fail は通ったとしない）
export function parseReport(report: JsonReport): RunOutcome {
  const outcome: RunOutcome = new Map();
  const walk = (suite: JsonSuite, titles: string[]) => {
    const path = suite.file !== undefined && titles.length === 0 ? [suite.file] : titles;
    for (const spec of suite.specs ?? []) {
      const key = [...path, spec.title].join(" › ");
      const passed = spec.tests.every(
        (t) => t.results.length > 0 && t.results.every((r) => r.status === "passed"),
      );
      outcome.set(key, passed && spec.tests.length > 0);
    }
    for (const child of suite.suites ?? []) walk(child, [...path, child.title]);
  };
  for (const suite of report.suites) walk(suite, []);
  return outcome;
}

export type RunOptions = {
  workDir: string;
  baseURL: string;
  // この回の一時ファイルを置く場所
  runDir: string;
};

export async function runPlaywright({ workDir, baseURL, runDir }: RunOptions): Promise<RunResult> {
  rmSync(runDir, { recursive: true, force: true });
  mkdirSync(runDir, { recursive: true });
  const reportFile = join(runDir, "report.json");
  const configFile = join(runDir, "playwright.config.mjs");
  const config = {
    testDir: workDir,
    testMatch: ["**/*.spec.ts", "**/*.spec.js"],
    testIgnore: ["**/node_modules/**", "**/.stamp-camp/**"],
    outputDir: join(runDir, "test-results"),
    fullyParallel: false,
    workers: 1,
    retries: 0,
    forbidOnly: false,
    reporter: [["json", { outputFile: reportFile }]],
    use: { baseURL, trace: "off", screenshot: "off", video: "off" },
  };
  writeFileSync(configFile, `export default ${JSON.stringify(config, null, 2)};\n`);

  const stderr = await new Promise<string>((resolve) => {
    const child = spawn(process.execPath, [PLAYWRIGHT_CLI, "test", "--config", configFile], {
      cwd: workDir,
      env: { ...process.env, FORCE_COLOR: "0" },
      stdio: ["ignore", "ignore", "pipe"],
    });
    let text = "";
    child.stderr.on("data", (chunk: Buffer) => (text += chunk.toString()));
    // 1回の実行は10分まで
    const timer = setTimeout(() => child.kill(), 10 * 60 * 1000);
    child.on("exit", () => {
      clearTimeout(timer);
      resolve(text);
    });
  });

  let report: JsonReport;
  try {
    report = JSON.parse(readFileSync(reportFile, "utf8")) as JsonReport;
  } catch {
    return { ok: false, message: stderr.trim() || "テストの結果を読めませんでした" };
  }
  const outcome = parseReport(report);
  if (outcome.size === 0 && (report.errors?.length ?? 0) > 0) {
    const message = report.errors?.map((e) => e.message ?? "").join("\n") ?? "";
    return { ok: false, message: message.trim() || stderr.trim() };
  }
  return { ok: true, outcome };
}
