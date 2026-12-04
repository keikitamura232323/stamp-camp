import { RULES, type Finding, type RuleId } from "./inspect.ts";
import type { RunOutcome } from "./playwright-run.ts";

// 4つの軸の計算（docs/prep/06）。ここは画面にもショップにも触らない、計算だけ。

export type AxisScores = {
  works: number;
  stable: number;
  protects: number;
  robust: number;
};

export type VariantVerdict = {
  variant: string;
  // 正常版で毎回通ったテストのどれかが、3回とも落ちたか
  caught: boolean;
  // 3回で結果がそろわなかったテスト（見抜いた扱いにしない）
  unsettledTests: string[];
  // 3回とも落ちた、正常版で毎回通ったテスト
  catchingTests: string[];
};

export type TestSummary = {
  name: string;
  // 正常版の各回で通ったか
  normalRuns: boolean[];
};

export type Grade = {
  scores: AxisScores;
  tests: TestSummary[];
  variants: VariantVerdict[];
  robustFindings: Finding[];
  // 採点を無効にする書き方が見つかったとき
  invalid: boolean;
};

const percent = (part: number, whole: number) =>
  whole === 0 ? 0 : Math.round((part / whole) * 100);

// 正常版の結果から、テストの一覧を作る（どの回にも出てこなかったテストは、その回は落ちた扱い）
function testNames(runs: readonly RunOutcome[]): string[] {
  const names = new Set<string>();
  for (const run of runs) for (const name of run.keys()) names.add(name);
  return [...names].sort();
}

export function scoreRobust(findings: readonly Finding[]): { score: number; invalid: boolean } {
  const rules = new Set<RuleId>(findings.map((f) => f.rule));
  if ([...rules].some((r) => RULES[r].penalty === null)) return { score: 0, invalid: true };
  // 同じ種類の書き方は、何か所あっても1回だけ引く
  const penalty = [...rules].reduce((sum, r) => sum + (RULES[r].penalty ?? 0), 0);
  return { score: Math.max(0, 100 - penalty), invalid: false };
}

export function grade(input: {
  normalRuns: readonly RunOutcome[];
  variantRuns: ReadonlyMap<string, readonly RunOutcome[]>;
  findings: readonly Finding[];
}): Grade {
  const names = testNames(input.normalRuns);
  const tests: TestSummary[] = names.map((name) => ({
    name,
    normalRuns: input.normalRuns.map((run) => run.get(name) === true),
  }));
  const robust = scoreRobust(input.findings);

  // テストが1件もないときは、すべての軸を0点にする
  if (tests.length === 0) {
    return {
      scores: { works: 0, stable: 0, protects: 0, robust: 0 },
      tests,
      variants: [...input.variantRuns.keys()].map((variant) => ({
        variant,
        caught: false,
        unsettledTests: [],
        catchingTests: [],
      })),
      robustFindings: [...input.findings],
      invalid: robust.invalid,
    };
  }

  const alwaysPass = tests.filter((t) => t.normalRuns.every(Boolean)).map((t) => t.name);
  const consistent = tests.filter(
    (t) => t.normalRuns.every(Boolean) || t.normalRuns.every((p) => !p),
  );

  const variants: VariantVerdict[] = [...input.variantRuns].map(([variant, runs]) => {
    const unsettledTests: string[] = [];
    const catchingTests: string[] = [];
    for (const name of alwaysPass) {
      const results = runs.map((run) => run.get(name) === true);
      if (results.every((p) => !p)) catchingTests.push(name);
      else if (!results.every(Boolean)) unsettledTests.push(name);
    }
    return { variant, caught: catchingTests.length > 0, unsettledTests, catchingTests };
  });

  return {
    scores: {
      works: percent(alwaysPass.length, tests.length),
      stable: percent(consistent.length, tests.length),
      protects: percent(variants.filter((v) => v.caught).length, variants.length),
      robust: robust.score,
    },
    tests,
    variants,
    robustFindings: [...input.findings],
    invalid: robust.invalid,
  };
}

export type ClearCondition = { protectedThreshold: number };

// クリアの条件：動く100、安定100、守れているは問題ごと（既定100）、壊れにくい書き方は80以上
export function isCleared(g: Grade, condition: ClearCondition): boolean {
  return (
    !g.invalid &&
    g.tests.length > 0 &&
    g.scores.works === 100 &&
    g.scores.stable === 100 &&
    g.scores.protects >= condition.protectedThreshold &&
    g.scores.robust >= 80
  );
}
