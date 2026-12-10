// 正常版と、画面側の壊した版をすべてビルドする（e2e/app/dist/<版>）。
// フォント（e2e/app/fonts）も、パッケージから写し直す。
import "./copy-fonts.ts";
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { SCREEN_VARIANTS } from "../../server/src/variant.ts";

const appDir = fileURLToPath(new URL("..", import.meta.url));

// 消した版が残らないよう、いったん全部消してから作り直す
rmSync(new URL("../dist", import.meta.url), { recursive: true, force: true });

for (const variant of ["normal", ...SCREEN_VARIANTS]) {
  console.log(`== ${variant}`);
  // vite.config.ts は、ビルドのたびにこの環境変数を読み直す
  process.env.STAMP_SCREEN_VARIANT = variant;
  await build({ root: appDir, logLevel: "warn" });
}
