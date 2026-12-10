# ライセンス

Stamp Camp は「ソース公開」のプロジェクトです。非営利の目的なら、無料で使い、写し、書き換えられます。商用の利用は認めていません（そのため、OSI の定義する「オープンソース」ではありません）。

中身によって、ライセンスが3つに分かれています。

| 対象                                                                                                | ライセンス                                                      | 全文                                                                                                                             |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| コード（下の2つと、同梱しているフォント以外のすべて。配布用のテストコードと模範解答のコードを含む） | PolyForm Noncommercial License 1.0.0                            | [LICENSES/PolyForm-Noncommercial-1.0.0.md](LICENSES/PolyForm-Noncommercial-1.0.0.md)                                             |
| 問題文と文書（`e2e/quests/` の中の `.md` と `.feature` のファイル、`docs/` の中のファイル）         | クリエイティブ・コモンズ 表示 - 非営利 4.0 国際（CC BY-NC 4.0） | [LICENSES/CC-BY-NC-4.0.txt](LICENSES/CC-BY-NC-4.0.txt)（[日本語の概要](https://creativecommons.org/licenses/by-nc/4.0/deed.ja)） |
| ドット絵とマスコット「Stubby」（`docs/` の中のドット絵のデータを含む）                              | すべての権利を留保（ライセンスしない）                          | —                                                                                                                                |

## コード（PolyForm Noncommercial 1.0.0）

Required Notice: Copyright 2026 keikitamura232323 (https://github.com/keikitamura232323/stamp-camp)

コードの一部でも写して配るときは、ライセンスの全文（または上の URL）と、この `Required Notice:` の行を一緒に渡してください。

## 問題文と文書（CC BY-NC 4.0）

使うときは、次のように表示してください。

> Stamp Camp（keikitamura232323）「冒険の書」 https://github.com/keikitamura232323/stamp-camp / CC BY-NC 4.0

書き換えた場合は、書き換えたことも示してください。

## ドット絵、Stubby、名前

- ドット絵とマスコット「Stubby」は、上の2つのライセンスの対象外です。すべての権利を留保しています。このリポジトリの外で使うことは認めていません。
- 「Stamp Camp」と「Stubby」の名前は、このプロジェクトを指すときに使ってかまいません。ただし、書き換えた版や別のサービスに使って、このプロジェクトそのもの、またはこのプロジェクトが認めたものだと誤解されるような使い方はしないでください。

## 同梱しているフォント（SIL Open Font License 1.1）

練習用ショップの画面は、次のフォントを `e2e/app/fonts/` に同梱しています。学習者のPCから外部に通信しないようにするためです。フォントは、このプロジェクトのものではありません。SIL Open Font License 1.1 に従います。

| フォント     | 写した元                                                                                                                           | 全文と著作権の表示                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| DotGothic16  | [@fontsource/dotgothic16](https://www.npmjs.com/package/@fontsource/dotgothic16) 5.3.1（woff2 のファイルだけ）                     | [LICENSES/OFL-1.1-DotGothic16.txt](LICENSES/OFL-1.1-DotGothic16.txt) |
| Noto Sans JP | [@fontsource-variable/noto-sans-jp](https://www.npmjs.com/package/@fontsource-variable/noto-sans-jp) 5.3.1（woff2 のファイルだけ） | [LICENSES/OFL-1.1-NotoSansJP.txt](LICENSES/OFL-1.1-NotoSansJP.txt)   |

全文は、Google Fonts の公式のリポジトリ（[google/fonts](https://github.com/google/fonts)）の `ofl/dotgothic16/OFL.txt`（コミット `a7a3d21`）と `ofl/notosansjp/OFL.txt`（コミット `295d98a`）を、書き換えずに置いています。

## 依存しているソフトウェア

`node_modules/` に入る依存パッケージ（Playwright、Hono、React など）は、それぞれのライセンスに従います。

---

## License (English summary)

Stamp Camp is source-available, not open source. Noncommercial use only.

- Code: [PolyForm Noncommercial License 1.0.0](LICENSES/PolyForm-Noncommercial-1.0.0.md). Required Notice: Copyright 2026 keikitamura232323 (https://github.com/keikitamura232323/stamp-camp)
- Quest texts and documents (`.md` and `.feature` files under `e2e/quests/`, files under `docs/`): [CC BY-NC 4.0](LICENSES/CC-BY-NC-4.0.txt)
- Pixel art and the mascot "Stubby": all rights reserved.
- Bundled fonts (`e2e/app/fonts/`: DotGothic16, Noto Sans JP): SIL Open Font License 1.1 ([LICENSES/OFL-1.1-DotGothic16.txt](LICENSES/OFL-1.1-DotGothic16.txt), [LICENSES/OFL-1.1-NotoSansJP.txt](LICENSES/OFL-1.1-NotoSansJP.txt))
