import type { ScreenVariant } from "../../server/src/variant.ts";

declare global {
  // ビルド時に、版の名前の文字列に置き換わる（vite.config.ts の define）
  const __SCREEN_VARIANT__: "normal" | ScreenVariant;
}
