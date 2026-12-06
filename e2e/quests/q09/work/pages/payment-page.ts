import type { Locator, Page } from "@playwright/test";
import { CheckoutSteps } from "./checkout-steps.ts";
import { ReviewPage } from "./review-page.ts";
import { ShippingPage } from "./shipping-page.ts";

export type PaymentMethodName = "代金引換" | "コンビニ払い" | "銀行振込";

// 購入：支払い方法（/checkout/payment）
export class PaymentPage {
  readonly #page: Page;
  readonly heading: Locator;
  readonly steps: CheckoutSteps;
  readonly nextButton: Locator;
  readonly backButton: Locator;
  readonly error: Locator;

  constructor(page: Page) {
    this.#page = page;
    this.heading = page.getByRole("heading", { name: "支払い方法", level: 1 });
    this.steps = new CheckoutSteps(page);
    this.nextButton = page.getByRole("button", { name: "次へ" });
    this.backButton = page.getByRole("button", { name: "戻る" });
    this.error = page.getByTestId("error-payment");
  }

  async goto(): Promise<void> {
    await this.#page.goto("/checkout/payment");
  }

  method(name: PaymentMethodName): Locator {
    return this.#page.getByRole("radio", { name: new RegExp(`^${name}`) });
  }

  async choose(name: PaymentMethodName): Promise<void> {
    await this.method(name).check();
  }

  async continueToReview(): Promise<ReviewPage> {
    await this.nextButton.click();
    return new ReviewPage(this.#page);
  }

  async submitExpectingError(): Promise<PaymentPage> {
    await this.nextButton.click();
    return this;
  }

  async back(): Promise<ShippingPage> {
    await this.backButton.click();
    return new ShippingPage(this.#page);
  }
}
