# 紹介ページ

公開デモ（GitHub Pages）の紹介ページです（https://keikitamura232323.github.io/stamp-camp/）。`.github/workflows/pages.yml` が置く。画面のスクリーンショット、戦果の例、冒険の書の一覧、始め方を載せます。動くショップは置きません。

- `index.html`、`style.css`：ページそのもの（ビルドなし。素の HTML と CSS）。
- `images/`：ショップの画面のスクリーンショット。`node e2e/grader/scripts/site-screenshots.ts` で撮り直せる。
- `serve.ts`：手元で見るための小さなサーバー（`node site/serve.ts` → http://127.0.0.1:5180/）。`/fonts/` は `e2e/app/fonts` を配る。公開するときは、フォントを `fonts/` に写して一緒に置く。
