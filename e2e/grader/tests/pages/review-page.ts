import type { Locator, Page } from "@playwright/test";
import { CheckoutSteps } from "./checkout-steps.ts";
import { OrderCompletePage } from "./order-complete-page.ts";
import { PaymentPage } from "./payment-page.ts";
import { ShippingPage } from "./shipping-page.ts";

// 購入：確認（/checkout/review）
export class ReviewPage {
  readonly #page: Page;
  readonly heading: Locator;
  readonly steps: CheckoutSteps;
  readonly shippingDetails: Locator;
  readonly paymentMethod: Locator;
  readonly lines: Locator;
  readonly subtotal: Locator;
  readonly discount: Locator;
  readonly shipping: Locator;
  readonly paymentFee: Locator;
  readonly total: Locator;
  readonly placeOrderButton: Locator;
  // 注文を確定している間の表示
  readonly processing: Locator;
  // 注文の確定に失敗したときの理由
  readonly orderError: Locator;
  readonly changeShippingLink: Locator;
  readonly changePaymentLink: Locator;

  constructor(page: Page) {
    this.#page = page;
    this.heading = page.getByRole("heading", { name: "ご注文内容の確認" });
    this.steps = new CheckoutSteps(page);
    this.shippingDetails = page.getByTestId("review-shipping");
    this.paymentMethod = page.getByTestId("review-payment");
    this.lines = page.getByTestId("review-line");
    this.subtotal = page.getByTestId("summary-subtotal");
    this.discount = page.getByTestId("summary-discount");
    this.shipping = page.getByTestId("summary-shipping");
    this.paymentFee = page.getByTestId("summary-payment-fee");
    this.total = page.getByTestId("summary-total");
    this.placeOrderButton = page.getByRole("button", { name: "注文を確定する" });
    this.processing = page.getByRole("status").filter({ hasText: "注文を確定しています" });
    this.orderError = page.getByRole("alert");
    this.changeShippingLink = page.getByRole("link", { name: "お届け先を変更する" });
    this.changePaymentLink = page.getByRole("link", { name: "支払い方法を変更する" });
  }

  async goto(): Promise<void> {
    await this.#page.goto("/checkout/review");
  }

  async placeOrder(): Promise<OrderCompletePage> {
    await this.placeOrderButton.click();
    return new OrderCompletePage(this.#page);
  }

  // 確定に失敗して、確認画面にとどまるとき
  async placeOrderExpectingFailure(): Promise<ReviewPage> {
    await this.placeOrderButton.click();
    return this;
  }

  async changeShipping(): Promise<ShippingPage> {
    await this.changeShippingLink.click();
    return new ShippingPage(this.#page);
  }

  async changePayment(): Promise<PaymentPage> {
    await this.changePaymentLink.click();
    return new PaymentPage(this.#page);
  }
}
