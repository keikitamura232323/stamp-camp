import { z } from "zod";

// 起動時の設定。採点CLIは環境変数で渡す。
const ConfigSchema = z.object({
  port: z.coerce.number().int().min(1).max(65535).default(5170),
});

export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  return ConfigSchema.parse({
    port: env.STAMP_PORT,
  });
}

// 同じネットワークのほかの機器から届かないよう、自分のPCだけで待ち受ける。
export const HOST = "127.0.0.1";
