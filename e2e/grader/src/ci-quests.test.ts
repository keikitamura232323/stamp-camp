import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { gradeCi } from "./ci-grade.ts";
import { QUESTS_DIR } from "./paths.ts";
import { loadQuest } from "./quest.ts";

// CI の問題（docs/prep/08）：配ったままのワークフローはクリアできず、模範解答は必須・推奨のすべてに合格する。
// ワークフローを読むだけなので、4つの軸の問題（test:quests）と違って、すぐ終わる。

const ciQuests = readdirSync(QUESTS_DIR)
  .filter((name) => /^q\d{2}$/.test(name))
  .map((id) => loadQuest(QUESTS_DIR, id))
  .filter((quest) => quest.grading === "ci");

describe("CI の問題", () => {
  it("1つ以上ある", () => {
    expect(ciQuests.map((q) => q.id)).toContain("q11");
  });

  it.each(ciQuests.map((q) => [q.id, q] as const))(
    "%s：配ったままはクリアできず、模範解答はすべて合格",
    (_id, quest) => {
      const distributed = gradeCi(quest, readFileSync(join(quest.workDir, quest.workflow), "utf8"));
      expect(distributed.parseError).toBeUndefined();
      expect(distributed.cleared).toBe(false);

      const answer = gradeCi(
        quest,
        readFileSync(join(quest.dir, "answer", quest.workflow), "utf8"),
      );
      expect(answer.items.filter((i) => !i.passed)).toEqual([]);
      expect(answer.cleared).toBe(true);
    },
  );
});
