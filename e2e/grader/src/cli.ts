import { existsSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { ZodError } from "zod";
import { QUESTS_DIR, REPO_ROOT, RUNS_DIR } from "./paths.ts";
import { loadQuest, type LoadedQuest } from "./quest.ts";
import { gradeCiDir } from "./ci-grade.ts";
import { addStamp, saveCiResult, saveResult } from "./records.ts";
import { formatCiReport, formatReport } from "./report.ts";
import { GradeError, runGrade } from "./run-grade.ts";
import { isCleared } from "./score.ts";

// 使い方：pnpm grade q01

async function selfGrade(quest: LoadedQuest): Promise<void> {
  console.log(`=== ${quest.id}「${quest.title}」（自己採点） ===\n`);
  console.log(`模範解答：${join(quest.dir, quest.modelAnswer ?? "")}\n`);
  if (quest.checklist.length > 0) {
    console.log("模範解答と照らし合わせて、次をすべて満たしているか確かめてください。");
    for (const item of quest.checklist) console.log(`  □ ${item}`);
    console.log("");
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question("すべて満たしていましたか？（y/N）");
  rl.close();
  if (/^y(es)?$/i.test(answer.trim())) {
    addStamp(REPO_ROOT, quest.id, new Date());
    console.log("★ クリア！ スタンプを押しました。");
  } else {
    console.log("また挑戦してください。");
  }
}

// CI の問題：ワークフローを読んで、チェック項目の合否を出す（ショップもテストも動かさない）
function ciGrade(quest: LoadedQuest): void {
  const file = join(quest.workDir, quest.workflow);
  if (!existsSync(file)) {
    throw new GradeError(`ワークフローのファイルがありません。${file} に書いてください`);
  }
  if (
    quest.playwrightConfig !== undefined &&
    !existsSync(join(quest.workDir, quest.playwrightConfig))
  ) {
    throw new GradeError(
      `Playwright の設定ファイルがありません（${join(quest.workDir, quest.playwrightConfig)}）`,
    );
  }
  const g = gradeCiDir(quest, quest.workDir);
  const now = new Date();
  const saved = saveCiResult(quest, g, now);
  if (g.cleared) addStamp(REPO_ROOT, quest.id, now);
  console.log(formatCiReport(quest, g, file));
  console.log("");
  console.log(`（結果は ${saved} に残しました）`);
}

async function main(args: string[]): Promise<number> {
  const id = args[0];
  if (id === undefined || id === "--help" || id === "-h") {
    console.log("使い方：pnpm grade <問題の番号>   例：pnpm grade q01");
    return id === undefined ? 1 : 0;
  }
  const quest = loadQuest(QUESTS_DIR, id);
  if (quest.grading === "self") {
    await selfGrade(quest);
    return 0;
  }
  if (quest.grading === "ci") {
    ciGrade(quest);
    return 0;
  }

  console.log(`${quest.id}「${quest.title}」を採点します（数分かかります）\n`);
  const started = Date.now();
  const g = await runGrade(quest, {
    runsDir: join(RUNS_DIR, quest.id),
    progress: (message) => console.log(`  … ${message}`),
  });
  const cleared = isCleared(g, quest);
  const now = new Date();
  const file = saveResult(quest, g, cleared, now);
  if (cleared) addStamp(REPO_ROOT, quest.id, now);

  console.log("");
  console.log(formatReport(quest, g, cleared));
  console.log("");
  console.log(`（${Math.round((Date.now() - started) / 1000)}秒。結果は ${file} に残しました）`);
  // クリアできなくても、採点そのものは終わったので0で終える（エラーのときだけ1）
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (error: unknown) => {
    if (error instanceof GradeError) console.error(error.message);
    else if (error instanceof ZodError) {
      console.error("quest.json の書き方に誤りがあります。");
      for (const issue of error.issues)
        console.error(`  ${issue.path.join(".")}：${issue.message}`);
    } else if (error instanceof Error) console.error(error.message);
    else console.error(error);
    process.exit(1);
  },
);
