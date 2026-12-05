import type { Locator, Page } from "@playwright/test";

// 通信に失敗したときの表示（部品）
export class LoadError {
  readonly message: Locator;
  readonly retryButton: Locator;

  constructor(page: Page) {
    this.message = page.getByText("通信に失敗しました。もう一度お試しください");
    this.retryButton = page.getByRole("button", { name: "もう一度読み込む" });
  }

  async retry(): Promise<void> {
    await this.retryButton.click();
  }
}
