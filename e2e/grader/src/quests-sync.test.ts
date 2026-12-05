import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { QUESTS_DIR } from "./paths.ts";

// 問題ごとに配るページオブジェクト（e2e/quests/<問題>/work/pages/）は、
// こちらの動作確認用（e2e/grader/tests/pages/）から写したもの。中身がずれていないかを確かめる（docs/prep/07 の論点D）。

const SOURCE = fileURLToPath(new URL("../tests/pages/", import.meta.url));

const copies = readdirSync(QUESTS_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^q\d{2}$/.test(d.name))
  .flatMap((d) => {
    const pages = join(QUESTS_DIR, d.name, "work", "pages");
    try {
      return readdirSync(pages).map((file) => ({ quest: d.name, file, path: join(pages, file) }));
    } catch {
      return [];
    }
  });

describe("配るページオブジェクト", () => {
  it("1つ以上ある", () => {
    expect(copies.length).toBeGreaterThan(0);
  });

  it.each(copies)("$quest/work/pages/$file は、動作確認用と同じ中身", ({ file, path }) => {
    expect(readFileSync(path, "utf8")).toBe(readFileSync(join(SOURCE, file), "utf8"));
  });
});
