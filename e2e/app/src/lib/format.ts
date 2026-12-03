const yenFormat = new Intl.NumberFormat("ja-JP");

// 1980 → "1,980円"
export function yen(value: number): string {
  return `${yenFormat.format(value)}円`;
}

// 数量の上限は「在庫数と10の小さい方」（docs/prep/01）
export function maxQuantity(stock: number): number {
  return Math.min(stock, 10);
}

const dateTimeFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

// "2026-11-15T19:30:00+09:00" → "2026年11月15日 19:30"（日本時間）
export function dateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso));
}
