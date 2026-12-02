import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { HOST, loadConfig } from "./config.ts";

const config = loadConfig(process.env);
const screenDir = fileURLToPath(new URL("../../app/dist/normal", import.meta.url));
const app = createApp({
  screenDir,
  variant: config.variant,
  latency: { minMs: config.latencyMinMs, maxMs: config.latencyMaxMs, seed: config.seed },
});

serve({ fetch: app.fetch, hostname: HOST, port: config.port }, (info) => {
  // 版の名前は、学習者が見る端末にも出さない（採点CLIが自分で記録する）。
  console.log(`練習用ショップを起動しました: http://${HOST}:${info.port}/`);
});
