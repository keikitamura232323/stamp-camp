import { describe, expect, it } from "vitest";
import { seededRandom } from "./latency.ts";

describe("seededRandom", () => {
  it("同じ種なら、同じ並びになる", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    const take = (r: () => number) => Array.from({ length: 5 }, r);
    expect(take(a)).toEqual(take(b));
  });

  it("違う種なら、違う並びになる", () => {
    expect(seededRandom(1)()).not.toBe(seededRandom(2)());
  });

  it("0以上1未満の値を返す", () => {
    const r = seededRandom(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("latency", () => {
  it("決めた幅のぶんだけ応答を遅らせる", async () => {
    const { Hono } = await import("hono");
    const { latency } = await import("./latency.ts");
    const app = new Hono();
    app.use("*", latency({ minMs: 60, maxMs: 60, seed: 1 }));
    app.get("/", (c) => c.text("ok"));
    const started = performance.now();
    await app.request("/");
    expect(performance.now() - started).toBeGreaterThanOrEqual(55);
  });
});
