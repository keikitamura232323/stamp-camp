import type { Locator, Page } from "@playwright/test";
import { CheckoutSteps } from "./checkout-steps.ts";
import { PaymentPage } from "./payment-page.ts";

export type ShippingForm = {
  name: string;
  postalCode: string;
  // 選択肢の表示名（例：東京都）。空文字なら「選択してください」
  prefecture: string;
  address: string;
  phone: string;
};

// 購入：お届け先（/checkout/shipping）
export class ShippingPage {
  readonly #page: Page;
  readonly heading: Locator;
  readonly steps: CheckoutSteps;
  readonly name: Locator;
  readonly postalCode: Locator;
  readonly prefecture: Locator;
  readonly address: Locator;
  readonly phone: Locator;
  readonly nextButton: Locator;
  readonly backToCartLink: Locator;
  readonly nameError: Locator;
  readonly postalCodeError: Locator;
  readonly prefectureError: Locator;
  readonly addressError: Locator;
  readonly phoneError: Locator;

  constructor(page: Page) {
    this.#page = page;
    this.heading = page.getByRole("heading", { name: "お届け先", level: 1 });
    this.steps = new CheckoutSteps(page);
    this.name = page.getByLabel("氏名");
    this.postalCode = page.getByLabel("郵便番号");
    this.prefecture = page.getByLabel("都道府県");
    this.address = page.getByLabel("住所");
    this.phone = page.getByLabel("電話番号");
    this.nextButton = page.getByRole("button", { name: "次へ" });
    this.backToCartLink = page.getByRole("link", { name: "カートに戻る" });
    this.nameError = page.getByTestId("error-name");
    this.postalCodeError = page.getByTestId("error-postalCode");
    this.prefectureError = page.getByTestId("error-prefecture");
    this.addressError = page.getByTestId("error-address");
    this.phoneError = page.getByTestId("error-phone");
  }

  async goto(): Promise<void> {
    await this.#page.goto("/checkout/shipping");
  }

  async fill(form: Partial<ShippingForm>): Promise<void> {
    if (form.name !== undefined) await this.name.fill(form.name);
    if (form.postalCode !== undefined) await this.postalCode.fill(form.postalCode);
    if (form.prefecture !== undefined) {
      await this.prefecture.selectOption(form.prefecture === "" ? "" : { label: form.prefecture });
    }
    if (form.address !== undefined) await this.address.fill(form.address);
    if (form.phone !== undefined) await this.phone.fill(form.phone);
  }

  // 入力が正しく、支払い方法へ進むとき
  async continueToPayment(): Promise<PaymentPage> {
    await this.nextButton.click();
    return new PaymentPage(this.#page);
  }

  // 入力に誤りがあり、この画面にとどまるとき
  async submitExpectingErrors(): Promise<ShippingPage> {
    await this.nextButton.click();
    return this;
  }
}
