const yenFormat = new Intl.NumberFormat("ja-JP");

// 1980 → "1,980円"
export function yen(value: number): string {
  return `${yenFormat.format(value)}円`;
}

// 数量の上限は「在庫数と10の小さい方」（docs/prep/01）
export function maxQuantity(stock: number): number {
  return Math.min(stock, 10);
}
