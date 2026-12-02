import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { HOST, loadConfig } from "./config.ts";

const config = loadConfig(process.env);
const screenDir = fileURLToPath(new URL("../../app/dist/normal", import.meta.url));
const app = createApp({ screenDir });

serve({ fetch: app.fetch, hostname: HOST, port: config.port }, (info) => {
  console.log(`練習用ショップを起動しました: http://${HOST}:${info.port}/`);
});
