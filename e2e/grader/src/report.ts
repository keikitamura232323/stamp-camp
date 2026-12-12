import type { CiGrade } from "./ci-grade.ts";
import { RULES, type RuleId } from "./inspect.ts";
import type { LoadedQuest } from "./quest.ts";
import type { Grade } from "./score.ts";

// 戦果の表示（端末向け、日本語）

const AXES = [
  ["works", "動く"],
  ["stable", "安定している"],
  ["protects", "守れている"],
  ["robust", "壊れにくい書き方"],
] as const;

function gauge(score: number): string {
  const filled = Math.round(score / 10);
  return `${"■".repeat(filled)}${"□".repeat(10 - filled)}`;
}

export function formatReport(quest: LoadedQuest, g: Grade, cleared: boolean): string {
  const lines: string[] = [];
  lines.push(`=== 戦果：${quest.id}「${quest.title}」 ===`, "");

  if (g.invalid) {
    lines.push("この戦果は無効です。", "");
    for (const f of g.robustFindings.filter((f) => RULES[f.rule].penalty === null)) {
      lines.push(`  ${f.file}:${f.line}  ${RULES[f.rule].label}`);
    }
    lines.push("", `  ${RULES["asset-fingerprint"].hint}`);
    return lines.join("\n");
  }

  if (g.tests.length === 0) {
    lines.push("テストが見つかりませんでした（すべて0点）。");
    lines.push(`  ${quest.workDir} に *.spec.ts を置いてください。`);
    return lines.join("\n");
  }

  for (const [key, label] of AXES) {
    const score = g.scores[key];
    lines.push(`  ${label.padEnd(8, "　")} ${gauge(score)} ${String(score).padStart(3)}点`);
  }
  lines.push("");

  // 動く・安定している
  const failing = g.tests.filter((t) => !t.normalRuns.every(Boolean));
  if (failing.length > 0) {
    lines.push("■ 正常版で落ちたテスト（左から1〜5回目。○通った ×落ちた）");
    for (const t of failing) {
      const marks = t.normalRuns.map((p) => (p ? "○" : "×")).join("");
      lines.push(`  ${marks}  ${t.name}`);
    }
    lines.push(
      "  1〜3回目は普通の遅れ（0.2〜0.8秒）、4〜5回目は広い遅れ（0.05〜1.5秒）で流しています。",
      "",
    );
  }

  // 守れている
  lines.push("■ 壊した版");
  for (const v of g.variants) {
    if (v.caught) {
      lines.push(`  ○ ${v.variant}：見抜いた（${v.catchingTests[0] ?? ""}）`);
    } else if (v.unsettledTests.length > 0) {
      lines.push(`  △ ${v.variant}：落ちたり通ったりした（見抜いた扱いにしない）`);
    } else {
      lines.push(`  × ${v.variant}：見抜けなかった`);
    }
  }
  if (g.scores.works === 0) {
    lines.push("  正常版で毎回通るテストがないので、壊した版は流していません。");
  }
  lines.push("");

  // 壊れにくい書き方
  if (g.robustFindings.length > 0) {
    lines.push("■ 壊れやすい書き方");
    const byRule = new Map<RuleId, string[]>();
    for (const f of g.robustFindings) {
      byRule.set(f.rule, [...(byRule.get(f.rule) ?? []), `${f.file}:${f.line}`]);
    }
    for (const [rule, places] of byRule) {
      lines.push(`  −${RULES[rule].penalty ?? 0} ${RULES[rule].label}：${places.join("、")}`);
      lines.push(`      ${RULES[rule].hint}`);
    }
    lines.push("");
  }

  lines.push(
    cleared
      ? "★ クリア！ スタンプを押しました。"
      : "クリアの条件：動く100・安定している100・守れている" +
          `${quest.protectedThreshold === 100 ? "100" : `${quest.protectedThreshold}以上`}` +
          "・壊れにくい書き方80以上",
  );
  return lines.join("\n");
}

// CI の問題の戦果（チェック項目の合否）
export function formatCiReport(quest: LoadedQuest, g: CiGrade, workflowFile: string): string {
  const lines: string[] = [];
  lines.push(`=== 戦果：${quest.id}「${quest.title}」 ===`, "");
  if (g.parseError !== undefined) {
    const at = g.parseError.line === undefined ? "" : `（${g.parseError.line}行目）`;
    lines.push(
      `ワークフローを読めませんでした${at}。`,
      `  ${g.parseError.message}`,
      `  ${workflowFile}`,
    );
    return lines.join("\n");
  }
  for (const [required, title] of [
    [true, "■ 必須"],
    [false, "■ 推奨"],
  ] as const) {
    const items = g.items.filter((i) => i.required === required);
    if (items.length === 0) continue;
    lines.push(title);
    for (const i of items) {
      const at = i.line === undefined ? "" : `（${i.line}行目）`;
      lines.push(`  ${i.passed ? "○" : "×"} ${i.label}：${i.reason}${i.passed ? "" : at}`);
      if (!i.passed) lines.push(`      ${i.hint}`);
    }
    lines.push("");
  }
  lines.push(
    "※ 書いてあるかを調べただけで、ワークフローは動かしていません。",
    "  本当に動くかは、問題文の「発展」の手順で、自分の fork で流して確かめてください。",
    "",
  );
  lines.push(g.cleared ? "★ クリア！ スタンプを押しました。" : "クリアの条件：必須の項目がすべて○");
  return lines.join("\n");
}
