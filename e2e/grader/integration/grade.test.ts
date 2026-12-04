import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadQuest } from "../src/quest.ts";
import { runGrade } from "../src/run-grade.ts";
import { isCleared } from "../src/score.ts";

// 採点CLIの通し確認：本物の練習用ショップと Playwright で、見本のテストを採点する。
// 数分かかるので、ふだんのユニットテストとは分けている（pnpm --filter @stamp-camp/grader test:integration）。

const QUESTS = fileURLToPath(new URL("./quests/", import.meta.url));

async function gradeQuest(id: string) {
  const quest = loadQuest(QUESTS, id);
  const runsDir = mkdtempSync(join(tmpdir(), "stamp-camp-runs-"));
  const g = await runGrade(quest, { runsDir, progress: () => {} });
  return { g, cleared: isCleared(g, quest) };
}

describe("採点の通し確認", { timeout: 10 * 60 * 1000 }, () => {
  it("良いテストは、4つの軸すべて100点でクリア", async () => {
    const { g, cleared } = await gradeQuest("q91");
    expect(g.scores).toEqual({ works: 100, stable: 100, protects: 100, robust: 100 });
    expect(g.variants.map((v) => [v.variant, v.caught])).toEqual([
      ["cart-02", true],
      ["search-04", true],
    ]);
    expect(cleared).toBe(true);
  });

  it("必ず落ちるテストは、壊した版で落ちても「守れている」にならない", async () => {
    const { g, cleared } = await gradeQuest("q92");
    expect(g.scores).toEqual({ works: 0, stable: 100, protects: 0, robust: 100 });
    expect(cleared).toBe(false);
  });

  it("何も確かめないテストは、動くが、守れていない", async () => {
    const { g, cleared } = await gradeQuest("q93");
    expect(g.scores).toEqual({ works: 100, stable: 100, protects: 0, robust: 85 });
    expect(cleared).toBe(false);
  });

  it("画面のファイル名を読むテストは、流さずに無効", async () => {
    const { g, cleared } = await gradeQuest("q94");
    expect(g.invalid).toBe(true);
    expect(g.tests).toEqual([]);
    expect(cleared).toBe(false);
  });

  it("壊れやすい書き方は、種類ごとに減点し、場所を返す", async () => {
    const { g } = await gradeQuest("q95");
    expect(g.scores.robust).toBe(50);
    expect(g.robustFindings.map((f) => [f.rule, f.line]).sort()).toEqual([
      ["css-xpath-locator", 7],
      ["fixed-wait", 6],
      ["non-retrying-assertion", 7],
    ]);
  });
});
