import { z } from "zod";
import { SCREEN_VARIANTS, SERVER_VARIANTS } from "./variant.ts";

// 起動時の設定。採点CLIは環境変数で渡す。
const ConfigSchema = z
  .object({
    port: z.coerce.number().int().min(1).max(65535).default(5170),
    variant: z.enum(["normal", ...SERVER_VARIANTS]).default("normal"),
    // 配る画面（e2e/app/dist/<版>）
    screenVariant: z.enum(["normal", ...SCREEN_VARIANTS]).default("normal"),
    // 応答の遅れ（ミリ秒）。普通の幅は200〜800ms（docs/prep/01）
    latencyMinMs: z.coerce.number().int().min(0).max(5000).default(200),
    latencyMaxMs: z.coerce.number().int().min(0).max(5000).default(800),
    // 遅れを作る乱数の種。同じ種なら、同じ順に同じ遅れになる
    seed: z.coerce.number().int().min(0).max(0xffffffff).default(1),
  })
  .refine((c) => c.latencyMinMs <= c.latencyMaxMs, {
    message: "STAMP_LATENCY_MIN_MS は STAMP_LATENCY_MAX_MS 以下にしてください",
  });

export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  return ConfigSchema.parse({
    port: env.STAMP_PORT,
    variant: env.STAMP_VARIANT,
    screenVariant: env.STAMP_SCREEN_VARIANT,
    latencyMinMs: env.STAMP_LATENCY_MIN_MS,
    latencyMaxMs: env.STAMP_LATENCY_MAX_MS,
    seed: env.STAMP_SEED,
  });
}

// 同じネットワークのほかの機器から届かないよう、自分のPCだけで待ち受ける。
export const HOST = "127.0.0.1";
