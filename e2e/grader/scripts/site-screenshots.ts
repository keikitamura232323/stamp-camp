// 紹介ページ（site/）に載せる、練習用ショップの画面のスクリーンショットを撮る。
// 正常版のショップを遅れなしで起動し、決まった手順で操作して site/images/ に保存する。
// 使い方：node e2e/grader/scripts/site-screenshots.ts
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "@playwright/test";

const PORT = 5199;
const BASE = `http://127.0.0.1:${PORT}`;
const serverMain = fileURLToPath(new URL("../../server/src/main.ts", import.meta.url));
const outDir = fileURLToPath(new URL("../../../site/images", import.meta.url));

async function waitForShop(): Promise<void> {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) return;
    } catch {
      // まだ起動していない
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("ショップが起動しませんでした");
}

async function shot(page: Page, name: string): Promise<void> {
  // フォントを読み終えてから撮る
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${outDir}/${name}.png` });
  console.log(`== ${name}.png`);
}

mkdirSync(outDir, { recursive: true });
const server = spawn(process.execPath, [serverMain], {
  env: {
    ...process.env,
    STAMP_PORT: String(PORT),
    STAMP_LATENCY_MIN_MS: "0",
    STAMP_LATENCY_MAX_MS: "0",
  },
  stdio: "ignore",
});

try {
  await waitForShop();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 960, height: 720 }, baseURL: BASE });

  // 商品一覧
  await page.goto("/");
  await page.getByTestId("product-card").first().waitFor();
  await shot(page, "shop-list");

  // カート（3品とクーポン）
  await page.evaluate(() =>
    localStorage.setItem(
      "stamp-camp-cart",
      JSON.stringify([
        { productId: 1, quantity: 1 },
        { productId: 2, quantity: 2 },
        { productId: 3, quantity: 1 },
      ]),
    ),
  );
  await page.goto("/cart");
  await page.getByLabel("クーポンコード").fill("WELCOME10");
  await page.getByRole("button", { name: "適用する" }).click();
  await page.getByTestId("applied-coupon").waitFor();
  await shot(page, "shop-cart");

  // 商品詳細
  await page.goto("/items/1");
  await page.getByRole("button", { name: "カートに追加" }).waitFor();
  await shot(page, "shop-item");

  await browser.close();
} finally {
  server.kill();
}
