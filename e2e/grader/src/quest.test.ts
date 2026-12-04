import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { planRuns } from "./plan.ts";
import { loadQuest } from "./quest.ts";
import { variantEnv } from "./shop.ts";

function questsWith(id: string, quest: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), "stamp-camp-quests-"));
  mkdirSync(join(dir, id));
  writeFileSync(join(dir, id, "quest.json"), JSON.stringify(quest));
  return dir;
}

const base = {
  id: "q01",
  title: "バッジを守る",
  level: "初級",
  type: "AI生成テストのレビュー",
  grading: "auto",
  targetVariants: ["cart-02"],
};

describe("問題の設定", () => {
  it("読み込んで、作業場所を足す", () => {
    const dir = questsWith("q01", base);
    const quest = loadQuest(dir, "q01");
    expect(quest).toMatchObject({ id: "q01", protectedThreshold: 100, checklist: [] });
    expect(quest.workDir).toBe(join(dir, "q01", "work"));
  });

  it("知らない版や、番号の形の誤りははじく", () => {
    expect(() =>
      loadQuest(questsWith("q01", { ...base, targetVariants: ["cart-99"] }), "q01"),
    ).toThrow();
    expect(() => loadQuest(questsWith("q01", base), "../q01")).toThrow("q01 のように");
    expect(() => loadQuest(questsWith("q01", base), "q02")).toThrow("見つかりません");
  });

  it("自動の問題には対象の版が、自己採点の問題には模範解答が要る", () => {
    expect(() => loadQuest(questsWith("q01", { ...base, targetVariants: [] }), "q01")).toThrow();
    expect(() =>
      loadQuest(questsWith("q01", { ...base, grading: "self", targetVariants: [] }), "q01"),
    ).toThrow();
    const self = loadQuest(
      questsWith("q01", { ...base, grading: "self", targetVariants: [], modelAnswer: "answer.md" }),
      "q01",
    );
    expect(self.grading).toBe("self");
  });
});

describe("流す回数と、版の切り替え", () => {
  it("正常版5回と、壊した版ごとに3回", () => {
    const plan = planRuns(["cart-01", "price-01"]);
    expect(plan.filter((r) => r.variant === "normal")).toHaveLength(5);
    expect(plan.filter((r) => r.variant === "cart-01")).toHaveLength(3);
    expect(plan).toHaveLength(11);
    // 広い幅の回がある
    expect(plan.some((r) => r.latency.minMs === 50 && r.latency.maxMs === 1500)).toBe(true);
  });

  it("画面の版、サーバーの版、両方の版", () => {
    expect(variantEnv("normal")).toEqual({});
    expect(variantEnv("cart-01")).toEqual({ STAMP_SCREEN_VARIANT: "cart-01" });
    expect(variantEnv("price-01")).toEqual({ STAMP_VARIANT: "price-01" });
    expect(variantEnv("checkout-01")).toEqual({
      STAMP_SCREEN_VARIANT: "checkout-01",
      STAMP_VARIANT: "checkout-01",
    });
    expect(() => variantEnv("nope")).toThrow();
  });
});
