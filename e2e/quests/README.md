# 冒険の書

問題ごとのフォルダ（`q01` など）を置く場所です。

- `quest.json`：問題の設定（形は [docs/prep/06](../../docs/prep/06-grader-design.md) の「問題の設定ファイル」）。
- `work/`：学習者がテストを書く場所。配布用のテストやページオブジェクトがあれば、最初からここに置く。
- `answer/`：模範解答と解説（解いたあとで読む）。自己採点の問題では、模範解答の文書。
- `API.md`：練習用ショップのAPI仕様書（テストの準備をAPIで行う問題で使う）。
- `answer/pages/`：模範解答だけが使うページオブジェクトや準備用のオブジェクト（例：q08 の `shop-api.ts`）。`work/pages/` と同じく、動作確認用から写し、ずれていないことをテストで確かめる。
- CI の問題（q11・q12）：`work/e2e.yml` に GitHub Actions のワークフローを書く。採点はチェック項目の合否（形は [docs/prep/08](../../docs/prep/08-ci-quests.md)）。
- 採点：リポジトリの直下で `pnpm grade q01`。結果は `work/.stamp-camp/result.json`、スタンプはリポジトリ直下の `.stamp-camp/stamps.json` に残る（どちらも git の管理には入れない）。

問題文（`.md` と `.feature`）のライセンスは CC BY-NC 4.0、コード（配布用のテストと模範解答を含む）は PolyForm Noncommercial 1.0.0 です。詳しくは [LICENSE.md](../../LICENSE.md) を見てください。
