import { existsSync } from "node:fs";
import { join } from "node:path";
import { inspectDirectory, listSources } from "./inspect.ts";
import { planRuns, type RunSpec } from "./plan.ts";
import { runPlaywright, type RunOutcome } from "./playwright-run.ts";
import type { LoadedQuest } from "./quest.ts";
import { grade, scoreRobust, type Grade } from "./score.ts";
import { startShop } from "./shop.ts";

export type Progress = (message: string) => void;

export class GradeError extends Error {}

// 1回の採点（docs/prep/06 の「1回の採点の流れ」）
export async function runGrade(
  quest: LoadedQuest,
  options: { runsDir: string; progress: Progress; plan?: RunSpec[] },
): Promise<Grade> {
  const { progress } = options;
  if (!existsSync(quest.workDir)) {
    throw new GradeError(`テストを書く場所がありません（${quest.workDir}）`);
  }

  // テストのファイルがまだないとき（指示の出し方の問題を始めたばかりなど）は、流さずに案内する
  if (!listSources(quest.workDir).some((path) => /\.spec\.[jt]s$/.test(path))) {
    throw new GradeError(
      `テストのファイル（名前が .spec.ts で終わるもの）がありません。${quest.workDir} に置いてください`,
    );
  }

  // 1. 壊れにくい書き方（ショップは起動しない）
  progress("テストのコードを調べています");
  const findings = inspectDirectory(quest.workDir);
  if (scoreRobust(findings).invalid) {
    // 版を見分ける書き方があれば、テストは流さずに止める
    return grade({ normalRuns: [], variantRuns: new Map(), findings });
  }

  const plan = options.plan ?? planRuns(quest.targetVariants);
  const normalPlan = plan.filter((r) => r.variant === "normal");
  const variantPlan = plan.filter((r) => r.variant !== "normal");

  const runOnce = async (run: RunSpec, index: number): Promise<RunOutcome> => {
    const shop = await startShop(run);
    try {
      const result = await runPlaywright({
        workDir: quest.workDir,
        baseURL: shop.baseURL,
        runDir: join(options.runsDir, `${run.variant}-${index}`),
      });
      if (!result.ok) {
        throw new GradeError(`テストを読み込めませんでした。\n${result.message}`);
      }
      return result.outcome;
    } finally {
      await shop.stop();
    }
  };

  // 2. 正常版
  const normalRuns: RunOutcome[] = [];
  for (const [i, run] of normalPlan.entries()) {
    progress(`正常版 ${i + 1}/${normalPlan.length} 回目`);
    normalRuns.push(await runOnce(run, i + 1));
  }

  // 3. 壊した版。正常版で毎回通ったテストがなければ、見抜ける版はないので流さない
  const variantRuns = new Map<string, RunOutcome[]>();
  for (const variant of quest.targetVariants) variantRuns.set(variant, []);
  const preview = grade({ normalRuns, variantRuns: new Map(), findings });
  if (preview.scores.works > 0) {
    const counts = new Map<string, number>();
    for (const run of variantPlan) {
      const n = (counts.get(run.variant) ?? 0) + 1;
      counts.set(run.variant, n);
      const total = variantPlan.filter((r) => r.variant === run.variant).length;
      const order = quest.targetVariants.indexOf(run.variant) + 1;
      progress(
        `壊した版 ${order}/${quest.targetVariants.length}（${run.variant}） ${n}/${total} 回目`,
      );
      variantRuns.get(run.variant)?.push(await runOnce(run, n));
    }
  }

  return grade({ normalRuns, variantRuns, findings });
}
