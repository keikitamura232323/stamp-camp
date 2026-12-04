import { describe, expect, it } from "vitest";
import type { Finding } from "./inspect.ts";
import type { RunOutcome } from "./playwright-run.ts";
import { grade, isCleared, scoreRobust } from "./score.ts";

const run = (entries: Record<string, boolean>): RunOutcome => new Map(Object.entries(entries));
const times = (n: number, entries: Record<string, boolean>) =>
  Array.from({ length: n }, () => run(entries));

describe("4つの軸の計算", () => {
  it("正常版で毎回通り、壊した版で毎回落ちるなら、すべて100点でクリア", () => {
    const g = grade({
      normalRuns: times(5, { a: true, b: true }),
      variantRuns: new Map([
        ["cart-01", times(3, { a: false, b: true })],
        ["cart-02", times(3, { a: true, b: false })],
      ]),
      findings: [],
    });
    expect(g.scores).toEqual({ works: 100, stable: 100, protects: 100, robust: 100 });
    expect(g.variants.map((v) => v.catchingTests)).toEqual([["a"], ["b"]]);
    expect(isCleared(g, { protectedThreshold: 100 })).toBe(true);
  });

  it("必ず落ちるテストは、壊した版で落ちても「守れている」に数えない", () => {
    const g = grade({
      normalRuns: times(5, { broken: false }),
      variantRuns: new Map([["cart-01", times(3, { broken: false })]]),
      findings: [],
    });
    expect(g.scores).toEqual({ works: 0, stable: 100, protects: 0, robust: 100 });
    expect(isCleared(g, { protectedThreshold: 0 })).toBe(false);
  });

  it("ときどき落ちるテストは、「動く」にも「安定している」にも入らない", () => {
    const g = grade({
      normalRuns: [
        run({ flaky: true, ok: true }),
        run({ flaky: true, ok: true }),
        run({ flaky: true, ok: true }),
        run({ flaky: false, ok: true }),
        run({ flaky: true, ok: true }),
      ],
      variantRuns: new Map([["cart-01", times(3, { flaky: false, ok: true })]]),
      findings: [],
    });
    expect(g.scores.works).toBe(50);
    expect(g.scores.stable).toBe(50);
    // ときどき落ちるテストが壊した版で落ちても、見抜いた扱いにしない
    expect(g.scores.protects).toBe(0);
  });

  it("壊した版で3回の結果がそろわなければ、見抜いた扱いにしない", () => {
    const g = grade({
      normalRuns: times(5, { a: true }),
      variantRuns: new Map([["cart-01", [run({ a: false }), run({ a: true }), run({ a: false })]]]),
      findings: [],
    });
    expect(g.variants[0]).toMatchObject({ caught: false, unsettledTests: ["a"] });
    expect(g.scores.protects).toBe(0);
  });

  it("ある回に出てこなかったテストは、その回は落ちた扱い", () => {
    const g = grade({
      normalRuns: [...times(4, { a: true, b: true }), run({ a: true })],
      variantRuns: new Map(),
      findings: [],
    });
    expect(g.tests.find((t) => t.name === "b")?.normalRuns).toEqual([
      true,
      true,
      true,
      true,
      false,
    ]);
  });

  it("テストが1件もなければ、すべて0点", () => {
    const g = grade({
      normalRuns: times(5, {}),
      variantRuns: new Map([["cart-01", []]]),
      findings: [],
    });
    expect(g.scores).toEqual({ works: 0, stable: 0, protects: 0, robust: 0 });
    expect(isCleared(g, { protectedThreshold: 0 })).toBe(false);
  });

  it("「守れている」は、見抜いた版の割合", () => {
    const g = grade({
      normalRuns: times(5, { a: true }),
      variantRuns: new Map([
        ["v1", times(3, { a: false })],
        ["v2", times(3, { a: true })],
        ["v3", times(3, { a: true })],
      ]),
      findings: [],
    });
    expect(g.scores.protects).toBe(33);
    expect(isCleared(g, { protectedThreshold: 30 })).toBe(true);
    expect(isCleared(g, { protectedThreshold: 100 })).toBe(false);
  });
});

describe("壊れにくい書き方の点", () => {
  const f = (rule: Finding["rule"], line = 1): Finding => ({ rule, file: "a.spec.ts", line });

  it("同じ種類は何か所あっても1回だけ引く", () => {
    expect(scoreRobust([f("fixed-wait", 1), f("fixed-wait", 2), f("fixed-wait", 3)])).toEqual({
      score: 80,
      invalid: false,
    });
  });

  it("種類ごとに引く（7種類すべてなら5点）", () => {
    expect(scoreRobust([f("fixed-wait"), f("css-xpath-locator")]).score).toBe(65);
    expect(
      scoreRobust([
        f("fixed-wait"),
        f("css-xpath-locator"),
        f("non-retrying-assertion"),
        f("force-action"),
        f("legacy-api"),
        f("no-assertion"),
        f("test-only"),
      ]).score,
    ).toBe(5);
  });

  it("画面のファイル名を読む書き方は、採点を無効にする", () => {
    const g = grade({
      normalRuns: times(5, { a: true }),
      variantRuns: new Map(),
      findings: [f("asset-fingerprint")],
    });
    expect(g.invalid).toBe(true);
    expect(isCleared(g, { protectedThreshold: 0 })).toBe(false);
  });

  it("80点ならクリアでき、75点ならクリアできない", () => {
    const base = {
      normalRuns: times(5, { a: true }),
      variantRuns: new Map([["v", times(3, { a: false })]]),
    };
    expect(
      isCleared(grade({ ...base, findings: [f("fixed-wait")] }), { protectedThreshold: 100 }),
    ).toBe(true);
    expect(
      isCleared(
        grade({ ...base, findings: [f("force-action"), f("test-only"), f("legacy-api")] }),
        {
          protectedThreshold: 100,
        },
      ),
    ).toBe(false);
  });
});
