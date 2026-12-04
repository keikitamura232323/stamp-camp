import { fileURLToPath } from "node:url";

// リポジトリの中の場所
export const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
export const QUESTS_DIR = fileURLToPath(new URL("../../quests/", import.meta.url));
export const SERVER_MAIN = fileURLToPath(new URL("../../server/src/main.ts", import.meta.url));
// 採点中の一時ファイル（Playwright の設定とレポート）。git の管理には入れない
export const RUNS_DIR = fileURLToPath(new URL("../.runs/", import.meta.url));
