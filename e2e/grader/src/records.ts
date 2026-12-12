import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { CiGrade } from "./ci-grade.ts";
import type { LoadedQuest } from "./quest.ts";
import type { Grade } from "./score.ts";

// 結果とスタンプを、学習者のPCにだけ残す（外には何も送らない）。

export type Stamp = { questId: string; clearedAt: string };

export function saveResult(quest: LoadedQuest, g: Grade, cleared: boolean, now: Date): string {
  const dir = join(quest.workDir, ".stamp-camp");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "result.json");
  const result = {
    questId: quest.id,
    gradedAt: now.toISOString(),
    cleared,
    invalid: g.invalid,
    scores: g.scores,
    tests: g.tests,
    variants: g.variants,
    robustFindings: g.robustFindings,
  };
  writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
  return file;
}

// CI の問題の結果（チェック項目の合否）
export function saveCiResult(quest: LoadedQuest, g: CiGrade, now: Date): string {
  const dir = join(quest.workDir, ".stamp-camp");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "result.json");
  const result = {
    questId: quest.id,
    gradedAt: now.toISOString(),
    cleared: g.cleared,
    parseError: g.parseError ?? null,
    checks: g.items.map(({ id, required, passed, reason, line }) => ({
      id,
      required,
      passed,
      reason,
      line: line ?? null,
    })),
  };
  writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
  return file;
}

function readStamps(file: string): Stamp[] {
  try {
    const value = JSON.parse(readFileSync(file, "utf8")) as unknown;
    return Array.isArray(value) ? (value as Stamp[]) : [];
  } catch {
    return [];
  }
}

// クリアした問題にスタンプを押す（同じ問題は最初の1回だけ記録する）
export function addStamp(repoRoot: string, questId: string, now: Date): Stamp[] {
  const dir = join(repoRoot, ".stamp-camp");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "stamps.json");
  const stamps = readStamps(file);
  if (!stamps.some((s) => s.questId === questId)) {
    stamps.push({ questId, clearedAt: now.toISOString() });
    writeFileSync(file, `${JSON.stringify(stamps, null, 2)}\n`);
  }
  return stamps;
}
