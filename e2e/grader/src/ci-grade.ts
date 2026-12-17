import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readPlaywrightConfig } from "./ci-config.ts";
import { CI_CHECKS, inspectWorkflow, type CiCheckId } from "./ci-inspect.ts";
import type { Quest } from "./quest.ts";

// CI の問題の採点：チェック項目ごとの合否。必須がすべて合格ならクリア（docs/prep/08。4つの軸とは別）

export type CiItem = {
  id: CiCheckId;
  label: string;
  hint: string;
  required: boolean;
  passed: boolean;
  reason: string;
  line?: number | undefined;
};

export type CiGrade = {
  parseError?: { message: string; line?: number | undefined };
  items: CiItem[];
  cleared: boolean;
};

// フォルダから、ワークフローと（使う問題なら）Playwright の設定を読んで採点する。
// 模範解答のように、ワークフローだけが別の場所にあるときは、configDir で設定の場所を渡す
export function gradeCiDir(quest: Quest, dir: string, configDir: string = dir): CiGrade {
  const config =
    quest.playwrightConfig === undefined
      ? undefined
      : readFileSync(join(configDir, quest.playwrightConfig), "utf8");
  return gradeCi(quest, readFileSync(join(dir, quest.workflow), "utf8"), config);
}

export function gradeCi(
  quest: Pick<Quest, "ciChecks">,
  source: string,
  playwrightConfig?: string,
): CiGrade {
  const checks = quest.ciChecks;
  if (checks === undefined) throw new Error("CI の問題ではありません");
  const inspection = inspectWorkflow(
    source,
    playwrightConfig === undefined ? undefined : readPlaywrightConfig(playwrightConfig),
  );
  if (!inspection.ok) {
    return {
      parseError: { message: inspection.message, line: inspection.line },
      items: [],
      cleared: false,
    };
  }
  const item = (id: CiCheckId, required: boolean): CiItem => ({
    id,
    ...CI_CHECKS[id],
    required,
    ...inspection.results[id],
  });
  const items = [
    ...checks.required.map((id) => item(id, true)),
    ...checks.recommended
      .filter((id) => !checks.required.includes(id))
      .map((id) => item(id, false)),
  ];
  return { items, cleared: items.filter((i) => i.required).every((i) => i.passed) };
}
