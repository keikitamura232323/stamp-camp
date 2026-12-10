// 紹介ページを手元で見るための、小さな静的サーバー（開発用）。
// site/ を配り、/fonts/ だけは e2e/app/fonts を配る（公開するときは、フォントを fonts/ に写して置く）。
// 使い方：node site/serve.ts → http://127.0.0.1:5180/
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const PORT = 5180;
const siteDir = fileURLToPath(new URL(".", import.meta.url));
const fontsDir = fileURLToPath(new URL("../e2e/app/fonts", import.meta.url));
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

// root の外を指すパスは null にする
function resolveIn(root: string, path: string): string | null {
  const full = normalize(join(root, path));
  return full.startsWith(root.endsWith(sep) ? root : root + sep) ? full : null;
}

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  const file = path.startsWith("/fonts/")
    ? resolveIn(fontsDir, path.slice("/fonts/".length))
    : resolveIn(siteDir, path === "/" ? "index.html" : path);
  const type = file === null ? undefined : TYPES[extname(file)];
  try {
    if (file === null || type === undefined) throw new Error("not found");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": type });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("見つかりません");
  }
}).listen(PORT, "127.0.0.1", () => {
  console.log(`紹介ページ: http://127.0.0.1:${PORT}/`);
});
