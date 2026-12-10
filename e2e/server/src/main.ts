import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { HOST, loadConfig } from "./config.ts";

const config = loadConfig(process.env);
const screenDir = fileURLToPath(new URL(`../../app/dist/${config.screenVariant}`, import.meta.url));
if (!existsSync(`${screenDir}/index.html`)) {
  throw new Error("ビルド済みの画面が見つかりません。e2e/app で pnpm build を実行してください");
}
const fontsDir = fileURLToPath(new URL("../../app/fonts", import.meta.url));
const app = createApp({
  screenDir,
  fontsDir,
  variant: config.variant,
  latency: { minMs: config.latencyMinMs, maxMs: config.latencyMaxMs, seed: config.seed },
  orderProcessingMs: 1000,
});

serve({ fetch: app.fetch, hostname: HOST, port: config.port }, (info) => {
  // 版の名前は、学習者が見る端末にも出さない（採点CLIが自分で記録する）。
  console.log(`練習用ショップを起動しました: http://${HOST}:${info.port}/`);
});
