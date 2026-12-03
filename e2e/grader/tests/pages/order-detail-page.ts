import type { Locator, Page } from "@playwright/test";
import { CancelDialog } from "./cancel-dialog.ts";

// 注文詳細（/orders/:id）
export class OrderDetailPage {
  readonly #page: Page;
  readonly heading: Locator;
  readonly orderNumber: Locator;
  readonly status: Locator;
  readonly lines: Locator;
  readonly total: Locator;
  readonly paymentFee: Locator;
  readonly shippingAddress: Locator;
  readonly paymentMethod: Locator;
  readonly cancelButton: Locator;
  readonly cancelDialog: CancelDialog;
  // キャンセルしたときの知らせ
  readonly cancelledNotice: Locator;
  // キャンセルに失敗したときの理由
  readonly cancelError: Locator;
  readonly notFoundHeading: Locator;

  constructor(page: Page) {
    this.#page = page;
    this.heading = page.getByRole("heading", { name: "注文詳細" });
    this.orderNumber = page.getByTestId("order-number");
    this.status = page.getByTestId("order-status");
    this.lines = page.getByTestId("order-line");
    this.total = page.getByTestId("summary-total");
    this.paymentFee = page.getByTestId("summary-payment-fee");
    this.shippingAddress = page.getByTestId("order-shipping");
    this.paymentMethod = page.getByTestId("order-payment");
    this.cancelButton = page.getByRole("button", { name: "キャンセルする" });
    this.cancelDialog = new CancelDialog(page);
    this.cancelledNotice = page.getByRole("status").filter({ hasText: "注文をキャンセルしました" });
    this.cancelError = page.getByRole("alert");
    this.notFoundHeading = page.getByRole("heading", { name: "注文が見つかりません" });
  }

  async goto(id: string): Promise<void> {
    await this.#page.goto(`/orders/${id}`);
  }

  // 「キャンセルする」を押して、確認ダイアログを開く
  async openCancelDialog(): Promise<CancelDialog> {
    await this.cancelButton.click();
    return this.cancelDialog;
  }
}
