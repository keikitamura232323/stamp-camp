// 1回の採点で流す回数と条件（docs/prep/04 の論点5、docs/prep/06）。
// シードは決まっているので、同じテストなら同じ遅れで流れ、学習者が再現できる。

export type Latency = { minMs: number; maxMs: number; seed: number };

export type RunSpec = {
  // "normal" か、壊した版の名前
  variant: string;
  latency: Latency;
};

const NORMAL_WIDTH = { minMs: 200, maxMs: 800 };
const WIDE_WIDTH = { minMs: 50, maxMs: 1500 };

// 正常版：普通の幅で3回、広い幅で2回
export const NORMAL_RUNS: readonly Latency[] = [
  { ...NORMAL_WIDTH, seed: 1 },
  { ...NORMAL_WIDTH, seed: 2 },
  { ...NORMAL_WIDTH, seed: 3 },
  { ...WIDE_WIDTH, seed: 4 },
  { ...WIDE_WIDTH, seed: 5 },
];

// 壊した版：1つにつき、普通の幅で3回
export const VARIANT_RUNS: readonly Latency[] = [
  { ...NORMAL_WIDTH, seed: 11 },
  { ...NORMAL_WIDTH, seed: 12 },
  { ...NORMAL_WIDTH, seed: 13 },
];

export function planRuns(targetVariants: readonly string[]): RunSpec[] {
  return [
    ...NORMAL_RUNS.map((latency) => ({ variant: "normal", latency })),
    ...targetVariants.flatMap((variant) => VARIANT_RUNS.map((latency) => ({ variant, latency }))),
  ];
}
