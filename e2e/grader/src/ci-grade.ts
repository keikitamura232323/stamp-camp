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

export function gradeCi(quest: Pick<Quest, "ciChecks">, source: string): CiGrade {
  const checks = quest.ciChecks;
  if (checks === undefined) throw new Error("CI の問題ではありません");
  const inspection = inspectWorkflow(source);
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
