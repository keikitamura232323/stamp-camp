import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { SCREEN_VARIANTS, SERVER_VARIANTS } from "../../server/src/variant.ts";
import { SERVER_MAIN } from "./paths.ts";
import type { RunSpec } from "./plan.ts";

const HOST = "127.0.0.1";

export type RunningShop = { baseURL: string; stop: () => Promise<void> };

// 空いているポートを1つ借りる
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, HOST, () => {
      const address = server.address();
      const port = typeof address === "object" && address !== null ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

// 版の名前から、起動時の設定を決める（画面の版はビルド済みの画面、サーバーの版は起動時の設定。両方の版もある）
export function variantEnv(variant: string): Record<string, string> {
  if (variant === "normal") return {};
  const env: Record<string, string> = {};
  if ((SCREEN_VARIANTS as readonly string[]).includes(variant)) env.STAMP_SCREEN_VARIANT = variant;
  if ((SERVER_VARIANTS as readonly string[]).includes(variant)) env.STAMP_VARIANT = variant;
  if (Object.keys(env).length === 0) throw new Error(`知らない版です（${variant}）`);
  return env;
}

async function waitForHealth(baseURL: string, exited: () => string | null): Promise<void> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const reason = exited();
    if (reason !== null) throw new Error(`練習用ショップが起動しませんでした。\n${reason}`);
    try {
      const res = await fetch(`${baseURL}/api/health`);
      if (res.ok) return;
    } catch {
      // まだ起動していない
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("練習用ショップの起動を15秒待ちましたが、応答がありませんでした");
}

// 練習用ショップを、版と遅れを指定して起動する。テストには baseURL だけを渡す
export async function startShop(run: RunSpec): Promise<RunningShop> {
  const port = await freePort();
  const child = spawn(process.execPath, [SERVER_MAIN], {
    env: {
      PATH: process.env.PATH ?? "",
      STAMP_PORT: String(port),
      STAMP_LATENCY_MIN_MS: String(run.latency.minMs),
      STAMP_LATENCY_MAX_MS: String(run.latency.maxMs),
      STAMP_SEED: String(run.latency.seed),
      ...variantEnv(run.variant),
    },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let stderr = "";
  let exitReason: string | null = null;
  child.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString()));
  child.on("exit", (code) => (exitReason = `終了コード ${code ?? "なし"}\n${stderr}`));

  const baseURL = `http://${HOST}:${port}`;
  const stop = () =>
    new Promise<void>((resolve) => {
      if (child.exitCode !== null) return resolve();
      child.once("exit", () => resolve());
      child.kill();
    });
  try {
    await waitForHealth(baseURL, () => exitReason);
  } catch (error) {
    await stop();
    throw error;
  }
  return { baseURL, stop };
}
