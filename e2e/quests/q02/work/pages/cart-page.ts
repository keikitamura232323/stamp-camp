import type { Locator, Page } from "@playwright/test";
import { LoadError } from "./load-error.ts";
import { ShippingPage } from "./shipping-page.ts";

// カートの1行（部品）
export class CartLine {
  readonly root: Locator;
  readonly quantity: Locator;
  readonly lineTotal: Locator;
  readonly removeButton: Locator;

  constructor(root: Locator) {
    this.root = root;
    this.quantity = root.getByRole("combobox");
    this.lineTotal = root.getByTestId("cart-line-total");
    this.removeButton = root.getByRole("button", { name: /を削除$/ });
  }

  async setQuantity(quantity: number): Promise<void> {
    await this.quantity.selectOption(String(quantity));
  }

  async remove(): Promise<void> {
    await this.removeButton.click();
  }
}

// カート（/cart）
export class CartPage {
  readonly #page: Page;
  readonly heading: Locator;
  readonly emptyMessage: Locator;
  readonly lines: Locator;
  readonly couponCode: Locator;
  readonly applyCouponButton: Locator;
  readonly appliedCoupon: Locator;
  readonly removeCouponButton: Locator;
  // クーポンの理由（使えない、自動で外れた、通信の失敗）
  readonly couponMessage: Locator;
  readonly subtotal: Locator;
  readonly discount: Locator;
  readonly shipping: Locator;
  readonly total: Locator;
  readonly checkoutLink: Locator;
  readonly loadError: LoadError;

  constructor(page: Page) {
    this.#page = page;
    this.heading = page.getByRole("heading", { name: "カート" });
    this.emptyMessage = page.getByText("カートは空です");
    this.lines = page.getByTestId("cart-line");
    this.couponCode = page.getByLabel("クーポンコード");
    this.applyCouponButton = page.getByRole("button", { name: "適用する" });
    this.appliedCoupon = page.getByTestId("applied-coupon");
    this.removeCouponButton = page.getByRole("button", { name: "外す" });
    this.couponMessage = page.getByRole("alert");
    this.subtotal = page.getByTestId("summary-subtotal");
    this.discount = page.getByTestId("summary-discount");
    this.shipping = page.getByTestId("summary-shipping");
    this.total = page.getByTestId("summary-total");
    this.checkoutLink = page.getByRole("link", { name: "購入手続きへ" });
    this.loadError = new LoadError(page);
  }

  async goto(): Promise<void> {
    await this.#page.goto("/cart");
  }

  // 商品名で行を選ぶ（同じ商品の行が2つあるときは、何番目かも渡す）
  line(name: string, nth = 0): CartLine {
    return new CartLine(this.lines.filter({ hasText: name }).nth(nth));
  }

  async applyCoupon(code: string): Promise<void> {
    await this.couponCode.fill(code);
    await this.applyCouponButton.click();
  }

  async removeCoupon(): Promise<void> {
    await this.removeCouponButton.click();
  }

  async proceedToCheckout(): Promise<ShippingPage> {
    await this.checkoutLink.click();
    return new ShippingPage(this.#page);
  }
}
