import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { gradeCiDir } from "./ci-grade.ts";
import type { CiCheckId } from "./ci-inspect.ts";
import { QUESTS_DIR } from "./paths.ts";
import { loadQuest } from "./quest.ts";

// CI の問題（docs/prep/08）：配ったままのワークフローはクリアできず、模範解答は必須・推奨のすべてに合格する。
// ワークフローを読むだけなので、4つの軸の問題（test:quests）と違って、すぐ終わる。

const ciQuests = readdirSync(QUESTS_DIR)
  .filter((name) => /^q\d{2}$/.test(name))
  .map((id) => loadQuest(QUESTS_DIR, id))
  .filter((quest) => quest.grading === "ci");

// 配ったままのワークフローで、不合格になる項目
const DISTRIBUTED_FAILS: Record<string, CiCheckId[]> = {
  q11: [
    "install-browsers",
    "upload-report",
    "least-permissions",
    "frozen-install",
    "pin-actions",
    "no-persist-credentials",
  ],
  q12: [
    "no-swallowed-failure",
    "no-hidden-flaky",
    "keep-trace",
    "job-timeout",
    "cancel-old-runs",
    "report-retention",
  ],
};

describe("CI の問題", () => {
  it("期待を書いた問題が、実際にある", () => {
    expect(ciQuests.map((q) => q.id)).toEqual(Object.keys(DISTRIBUTED_FAILS));
  });

  it.each(ciQuests.map((q) => [q.id, q] as const))(
    "%s：配ったままはクリアできず、模範解答はすべて合格",
    (id, quest) => {
      const distributed = gradeCiDir(quest, quest.workDir);
      expect(distributed.items.filter((i) => !i.passed).map((i) => i.id)).toEqual(
        DISTRIBUTED_FAILS[id],
      );
      expect(distributed.cleared).toBe(false);

      const answer = gradeCiDir(quest, join(quest.dir, "answer"), quest.workDir);
      expect(answer.items.filter((i) => !i.passed)).toEqual([]);
      expect(answer.cleared).toBe(true);
    },
  );
});
