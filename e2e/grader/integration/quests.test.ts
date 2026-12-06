import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { QUESTS_DIR } from "../src/paths.ts";
import { loadQuest, type LoadedQuest } from "../src/quest.ts";
import { GradeError, runGrade } from "../src/run-grade.ts";
import { isCleared, type Grade } from "../src/score.ts";

// 冒険の書の確認：配ったままのテストはクリアできず、模範解答はクリアできることを、本物の採点で確かめる。
// 数分かかる（pnpm --filter @stamp-camp/grader test:quests）。

// 配ったままのテストの、期待する点。"no-tests" は、テストを書く前の状態で配る問題（指示の出し方など）
const DISTRIBUTED: Record<string, Grade["scores"] | "no-tests"> = {
  q01: { works: 100, stable: 100, protects: 0, robust: 85 },
  q02: "no-tests",
  q03: { works: 100, stable: 100, protects: 0, robust: 100 },
  // 不安定な問題は、決まった乱数の遅れで、毎回同じ回が落ちる
  q04: { works: 50, stable: 50, protects: 0, robust: 65 },
  q05: { works: 0, stable: 0, protects: 0, robust: 65 },
  q06: { works: 100, stable: 100, protects: 0, robust: 100 },
  q07: { works: 100, stable: 100, protects: 0, robust: 100 },
  q08: "no-tests",
  q09: { works: 100, stable: 100, protects: 0, robust: 85 },
};

// 模範解答は、学習者の作業場所と同じ node_modules を使うよう、e2e/quests の中に写して採点する
const CHECK_DIR = join(QUESTS_DIR, ".answer-check");
afterAll(() => rmSync(CHECK_DIR, { recursive: true, force: true }));

async function grade(quest: LoadedQuest) {
  const runsDir = mkdtempSync(join(tmpdir(), "stamp-camp-quests-"));
  const g = await runGrade(quest, { runsDir, progress: () => {} });
  return { g, cleared: isCleared(g, quest) };
}

// 模範解答（answer/*.spec.ts）と、配るテスト以外の作業場所（ページオブジェクトなど）をまとめた場所で採点する
function answerQuest(quest: LoadedQuest): LoadedQuest {
  const root = join(CHECK_DIR, quest.id);
  rmSync(root, { recursive: true, force: true });
  mkdirSync(root, { recursive: true });
  cpSync(quest.workDir, join(root, "work"), {
    recursive: true,
    filter: (src) => !/\.spec\.ts$/.test(src) && !src.includes(".stamp-camp"),
  });
  cpSync(join(quest.dir, "answer"), join(root, "answer"), { recursive: true });
  return { ...quest, workDir: root };
}

const ids = Object.keys(DISTRIBUTED);

describe("冒険の書", { timeout: 15 * 60 * 1000 }, () => {
  it("採点の期待を書いた問題が、実際にある", () => {
    const present = readdirSync(QUESTS_DIR).filter((n) => /^q\d{2}$/.test(n));
    expect(present.filter((id) => loadQuest(QUESTS_DIR, id).grading === "auto").sort()).toEqual(
      ids.sort(),
    );
  });

  it.each(ids)("%s：配ったままのテストは、クリアできない", async (id) => {
    const quest = loadQuest(QUESTS_DIR, id);
    const expected = DISTRIBUTED[id];
    if (expected === "no-tests") {
      await expect(grade(quest)).rejects.toThrow(GradeError);
      await expect(grade(quest)).rejects.toThrow("テストのファイル");
      return;
    }
    const { g, cleared } = await grade(quest);
    expect(g.scores).toEqual(expected);
    expect(cleared).toBe(false);
  });

  it.each(ids)("%s：模範解答は、4つの軸すべて100点でクリア", async (id) => {
    const { g, cleared } = await grade(answerQuest(loadQuest(QUESTS_DIR, id)));
    expect(g.scores).toEqual({ works: 100, stable: 100, protects: 100, robust: 100 });
    expect(g.variants.every((v) => v.caught)).toBe(true);
    expect(cleared).toBe(true);
  });
});
