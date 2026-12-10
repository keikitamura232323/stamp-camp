// フォントのパッケージ（開発用の依存）から、woff2 のファイルを e2e/app/fonts に写し、
// 読み込み用の fonts.css を作る。サーバーは e2e/app/fonts を /fonts/ で配る。
// 学習者のPCから外部（Google Fonts など）に通信しないよう、フォントはリポジトリに置く。
// 画面の版ごとに写さないよう（7つ分になるため）、Vite のビルドには任せず、1か所にまとめる。
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const fontsDir = fileURLToPath(new URL("../fonts", import.meta.url));

// ライセンスの全文は、Google Fonts の公式の OFL.txt を LICENSES/ に置いている
// （パッケージの LICENSE は、Noto Sans JP の著作権の行が公式と違うため使わない）。
const PACKAGES = ["@fontsource/dotgothic16", "@fontsource-variable/noto-sans-jp"];

const URL_PATTERN = /url\(\.\/files\/([^)]+)\)\s*format\('([^']+)'\)/g;

// パッケージの index.css から、woff2 だけを読む @font-face を作り、使う woff2 の名前を返す
function convertCss(css: string): { css: string; files: string[] } {
  const files: string[] = [];
  const out = css.replace(/src:([^;]+);/g, (_all, src: string) => {
    const woff2 = [...src.matchAll(URL_PATTERN)].filter(([, file]) => file?.endsWith(".woff2"));
    const [, file, format] = woff2[0] ?? [];
    if (woff2.length !== 1 || file === undefined || format === undefined) {
      throw new Error(`woff2 が1つではない src があります: ${src}`);
    }
    files.push(file);
    return `src: url(/fonts/${file}) format('${format}');`;
  });
  return { css: out, files };
}

rmSync(fontsDir, { recursive: true, force: true });
mkdirSync(fontsDir);

const header = [
  "/* このファイルは scripts/copy-fonts.ts が作る。手で書き換えない。 */",
  "/* フォントは SIL Open Font License 1.1。全文はリポジトリの LICENSES/OFL-1.1-*.txt。 */",
];
const cssParts: string[] = [header.join("\n")];
for (const name of PACKAGES) {
  const pkgDir = dirname(require.resolve(`${name}/package.json`));
  const { version } = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8")) as {
    version: string;
  };
  const { css, files } = convertCss(readFileSync(join(pkgDir, "index.css"), "utf8"));
  for (const file of files) {
    copyFileSync(join(pkgDir, "files", file), join(fontsDir, file));
  }
  cssParts.push(`/* ${name} ${version} */\n${css.trim()}`);
  console.log(`== ${name} ${version}: woff2 ${files.length} 個`);
}
writeFileSync(join(fontsDir, "fonts.css"), `${cssParts.join("\n\n")}\n`);
