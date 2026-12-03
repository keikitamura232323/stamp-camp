// 購入フォームの入力チェック（docs/prep/01 の「購入フォーム」）。
// 入力チェックは画面とサーバーの両方で行うので、同じルールをここに1つだけ書き、両方から読み込む。
// 版の名前はここに書かない（画面のビルドに残さないため）。壊し方は options で受け取る。

export const PREFECTURES = [
  "北海道",
  "青森県",
  "岩手県",
  "宮城県",
  "秋田県",
  "山形県",
  "福島県",
  "茨城県",
  "栃木県",
  "群馬県",
  "埼玉県",
  "千葉県",
  "東京都",
  "神奈川県",
  "新潟県",
  "富山県",
  "石川県",
  "福井県",
  "山梨県",
  "長野県",
  "岐阜県",
  "静岡県",
  "愛知県",
  "三重県",
  "滋賀県",
  "京都府",
  "大阪府",
  "兵庫県",
  "奈良県",
  "和歌山県",
  "鳥取県",
  "島根県",
  "岡山県",
  "広島県",
  "山口県",
  "徳島県",
  "香川県",
  "愛媛県",
  "高知県",
  "福岡県",
  "佐賀県",
  "長崎県",
  "熊本県",
  "大分県",
  "宮崎県",
  "鹿児島県",
  "沖縄県",
] as const;

export const PAYMENT_METHODS = [
  { id: "cod", label: "代金引換（手数料330円）" },
  { id: "konbini", label: "コンビニ払い" },
  { id: "bank", label: "銀行振込" },
] as const;

export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]["id"];

export type ShippingInput = {
  name: string;
  postalCode: string;
  prefecture: string;
  address: string;
  phone: string;
};

export type ShippingField = keyof ShippingInput;
export type ShippingErrors = Partial<Record<ShippingField, string>>;

export type RuleOptions = {
  // 壊した版 checkout-01：郵便番号が6桁でも通る
  allowSixDigitPostalCode?: boolean;
};

export const NAME_MAX = 40;
export const ADDRESS_MAX = 100;

// 前後の空白を取り除いてから確かめる
export function normalizeShipping(input: ShippingInput): ShippingInput {
  return {
    name: input.name.trim(),
    postalCode: input.postalCode.trim(),
    prefecture: input.prefecture.trim(),
    address: input.address.trim(),
    phone: input.phone.trim(),
  };
}

// 文字数は、見た目の1文字を1と数える（絵文字などの組み合わせ文字も1文字）
function length(text: string): number {
  return [...new Intl.Segmenter("ja", { granularity: "grapheme" }).segment(text)].length;
}

export function validateShipping(raw: ShippingInput, options: RuleOptions = {}): ShippingErrors {
  const input = normalizeShipping(raw);
  const errors: ShippingErrors = {};

  if (input.name === "") errors.name = "氏名を入力してください";
  else if (length(input.name) > NAME_MAX)
    errors.name = `氏名は${NAME_MAX}文字以内で入力してください`;

  const postal = options.allowSixDigitPostalCode ? /^\d{3}-?\d{3,4}$/ : /^\d{3}-?\d{4}$/;
  if (input.postalCode === "") errors.postalCode = "郵便番号を入力してください";
  else if (!postal.test(input.postalCode)) {
    errors.postalCode = "郵便番号は7桁の数字で入力してください（例：123-4567）";
  }

  if (input.prefecture === "") errors.prefecture = "都道府県を選んでください";
  else if (!(PREFECTURES as readonly string[]).includes(input.prefecture)) {
    errors.prefecture = "都道府県を選び直してください";
  }

  if (input.address === "") errors.address = "住所を入力してください";
  else if (length(input.address) > ADDRESS_MAX) {
    errors.address = `住所は${ADDRESS_MAX}文字以内で入力してください`;
  }

  // 数字とハイフンだけ。ハイフンを除いて10〜11桁
  const digits = input.phone.replaceAll("-", "");
  if (input.phone === "") errors.phone = "電話番号を入力してください";
  else if (!/^[\d-]+$/.test(input.phone) || !/^\d{10,11}$/.test(digits)) {
    errors.phone = "電話番号は10〜11桁の数字で入力してください（ハイフン可）";
  }

  return errors;
}
