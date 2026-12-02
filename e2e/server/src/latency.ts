import type { MiddlewareHandler } from "hono";

// 決まった種から、毎回同じ並びの乱数（0以上1未満）を作る（mulberry32）。
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type LatencyOptions = { minMs: number; maxMs: number; seed: number };

// APIの応答を、決まった乱数で minMs〜maxMs ミリ秒遅らせる。
export function latency(options: LatencyOptions): MiddlewareHandler {
  const random = seededRandom(options.seed);
  const span = options.maxMs - options.minMs;
  return async (_c, next) => {
    const ms = options.minMs + Math.round(random() * span);
    if (ms > 0) await new Promise((resolve) => setTimeout(resolve, ms));
    await next();
  };
}
