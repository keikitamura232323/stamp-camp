import type { Locator, Page } from "@playwright/test";

// 注文をキャンセルするときの確認ダイアログ（部品）
export class CancelDialog {
  readonly root: Locator;
  readonly yesButton: Locator;
  readonly noButton: Locator;

  constructor(page: Page) {
    this.root = page.getByRole("dialog", { name: "この注文をキャンセルしますか？" });
    this.yesButton = this.root.getByRole("button", { name: "はい" });
    this.noButton = this.root.getByRole("button", { name: "いいえ" });
  }

  async confirm(): Promise<void> {
    await this.yesButton.click();
  }

  async dismiss(): Promise<void> {
    await this.noButton.click();
  }
}
