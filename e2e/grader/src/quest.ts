import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { SCREEN_VARIANTS, SERVER_VARIANTS } from "../../server/src/variant.ts";

// 問題の設定（e2e/quests/<問題>/quest.json）。docs/prep/06 の「問題の設定ファイル」

export const KNOWN_VARIANTS: readonly string[] = [
  ...new Set<string>([...SERVER_VARIANTS, ...SCREEN_VARIANTS]),
];

export const QuestSchema = z
  .object({
    id: z.string().regex(/^q\d{2}$/),
    title: z.string().min(1),
    level: z.enum(["初級", "中級", "上級"]),
    type: z.enum([
      "AI生成テストのレビュー",
      "不安定なテストの修正",
      "指示の出し方",
      "E2Eにする範囲の設計",
      "受け入れ条件からの検証",
    ]),
    grading: z.enum(["auto", "self"]),
    // 「守れている」で見る、対象の壊した版
    targetVariants: z
      .array(z.string().refine((v) => KNOWN_VARIANTS.includes(v), "知らない版です"))
      .default([]),
    // 「守れている」のクリアの条件（0〜100）
    protectedThreshold: z.number().int().min(0).max(100).default(100),
    // 自己採点の問題：模範解答の場所（問題のフォルダからの相対パス）と、照らし合わせる項目
    modelAnswer: z.string().optional(),
    checklist: z.array(z.string()).default([]),
  })
  .refine((q) => q.grading === "self" || q.targetVariants.length > 0, {
    message: "自動で採点する問題には、対象の壊した版が要ります",
  })
  .refine((q) => q.grading === "auto" || q.modelAnswer !== undefined, {
    message: "自己採点の問題には、模範解答の場所が要ります",
  });

export type Quest = z.infer<typeof QuestSchema>;

export type LoadedQuest = Quest & {
  dir: string;
  // 学習者がテストを書く場所
  workDir: string;
};

export function loadQuest(questsDir: string, id: string): LoadedQuest {
  if (!/^q\d{2}$/.test(id)) {
    throw new Error(`問題の番号は q01 のように書いてください（${id}）`);
  }
  const dir = join(questsDir, id);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(join(dir, "quest.json"), "utf8"));
  } catch {
    throw new Error(`問題 ${id} が見つかりません（${join(dir, "quest.json")}）`);
  }
  const quest = QuestSchema.parse(raw);
  if (quest.id !== id) throw new Error(`quest.json の id（${quest.id}）がフォルダ名と違います`);
  return { ...quest, dir, workDir: join(dir, "work") };
}
