// サーバー側の壊した版（docs/prep/02-broken-variants.md）。
// 採点CLIが起動時に環境変数 STAMP_VARIANT で1つ選ぶ。版の名前はブラウザに一切届けない。
// 作った版だけをここに並べる（まだ作っていない版を選ぶと、起動時にはじかれる）。
export const SERVER_VARIANTS = [
  "search-03", // 価格の上限が「未満」になる
  "search-04", // 「在庫ありのみ」が効かない
  "search-06", // 「価格の高い順」が文字列比較になる
  "price-01", // 10%引きの端数を四捨五入する
  "price-02", // 送料無料が「5,000円を超えたら」になる
  "price-04", // 期限切れのクーポンが通る
  "checkout-01", // 郵便番号が6桁でも通る（画面の版 checkout-01 と組で使う）
  "checkout-03", // 代金引換の手数料が合計に入らない
  "orders-02", // 発送済みの注文にもキャンセルボタンが出る（キャンセルもできる）
] as const;

export type ServerVariant = (typeof SERVER_VARIANTS)[number];

// 正常版は "normal"
export type Variant = ServerVariant | "normal";

// 画面側の壊した版。画面はビルドするときに版を焼き込み、e2e/app/dist/<版> に置く。
// 採点CLIは、起動時に環境変数 STAMP_SCREEN_VARIANT でどの画面を配るかを選ぶ。
// 画面のビルド（e2e/app）も、このリストを使う。
export const SCREEN_VARIANTS = [
  "cart-01", // 同じ商品を追加すると、数量が足されず行が2つになる
  "cart-02", // ヘッダーのバッジが種類数になる
  "error-01", // 商品一覧の取得に失敗しても、エラーを出さず「読み込み中」のまま止まる
  "checkout-01", // 郵便番号が6桁でも通る（サーバーの版 checkout-01 と組で使う）
  "checkout-05", // 注文後もカートが空にならない
  "orders-03", // 確認ダイアログで「いいえ」を選んでもキャンセルされる
] as const;

export type ScreenVariant = (typeof SCREEN_VARIANTS)[number];
