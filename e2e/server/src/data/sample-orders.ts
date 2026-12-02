// 初めて来たブラウザ（閲覧ごとの識別子）に入れておく、発送済みのサンプル注文。
// 初級の問題で、APIを使わずに「発送済みはキャンセルできない」を確かめられるようにする。
// 注文番号は、識別子ごとに注文を用意するときに振る。在庫は減らさない（最初から発送済みの注文として扱う）。

export type PaymentMethod = "cod" | "konbini" | "bank";

export type SampleOrder = {
  orderedAt: string; // 日本時間
  items: readonly { productId: number; quantity: number }[];
  payment: PaymentMethod;
  shipping: {
    name: string;
    postalCode: string;
    prefecture: string;
    address: string;
    phone: string;
  };
};

const SHIPPING = {
  name: "冒険 太郎",
  postalCode: "123-4567",
  prefecture: "東京都",
  address: "はじまりの村1-2-3",
  phone: "000-0000-0000",
} as const;

export const SAMPLE_ORDERS: readonly SampleOrder[] = [
  {
    // 小計 3,480円、送料 500円、コンビニ払い → 合計 3,980円
    orderedAt: "2026-11-01T10:00:00+09:00",
    items: [
      { productId: 21, quantity: 1 },
      { productId: 19, quantity: 1 },
    ],
    payment: "konbini",
    shipping: SHIPPING,
  },
  {
    // 小計 12,800円、送料 0円、代金引換 330円 → 合計 13,130円
    orderedAt: "2026-11-15T19:30:00+09:00",
    items: [{ productId: 8, quantity: 1 }],
    payment: "cod",
    shipping: SHIPPING,
  },
];
