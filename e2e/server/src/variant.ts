// サーバー側の壊した版（docs/prep/02-broken-variants.md）。
// 採点CLIが起動時に環境変数 STAMP_VARIANT で1つ選ぶ。版の名前はブラウザに一切届けない。
// 作った版だけをここに並べる（まだ作っていない版を選ぶと、起動時にはじかれる）。
export const SERVER_VARIANTS = [
  "search-03", // 価格の上限が「未満」になる
  "search-04", // 「在庫ありのみ」が効かない
  "search-06", // 「価格の高い順」が文字列比較になる
] as const;

export type ServerVariant = (typeof SERVER_VARIANTS)[number];

// 正常版は "normal"
export type Variant = ServerVariant | "normal";
