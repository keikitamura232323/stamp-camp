# 冒険の書

問題ごとのフォルダ（`q01` など）を置く場所です。

- `quest.json`：問題の設定（形は [docs/prep/06](../../docs/prep/06-grader-design.md) の「問題の設定ファイル」）。
- `work/`：学習者がテストを書く場所。配布用のテストやページオブジェクトがあれば、最初からここに置く。
- 採点：リポジトリの直下で `pnpm grade q01`。結果は `work/.stamp-camp/result.json`、スタンプはリポジトリ直下の `.stamp-camp/stamps.json` に残る（どちらも git の管理には入れない）。

問題文のライセンスは CC BY-NC 4.0 の予定です（ライセンス表記は公開前に置きます）。
