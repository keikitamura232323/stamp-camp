# 練習用ショップのAPI仕様書

冒険の書で使う、練習用ショップのAPIの一覧と、送る・返るデータの形です。テストの準備（注文を作る、発送済みにする など）をAPIで行うときに使ってください。画面の仕様は、各クエストの問題文にあります。

## 共通

- URLは、ショップを開いたときと同じ場所の `/api/...` です。Playwright では、`page.request.post("/api/orders", ...)` のように、`baseURL` からの道のりで書けます。
- 送るデータも返るデータも JSON です。金額は円（税込）の整数です。
- **閲覧ごとの識別子**：初めて来たブラウザに、サーバーがクッキー `sc_session` を渡します。注文と在庫は、この識別子ごとに分けて持ちます。どの識別子も、決まった在庫数とサンプル注文2件から始まります。
  - 画面とAPIで同じ注文を見るには、同じクッキーで呼ぶ必要があります。Playwright の `page.request` は、そのページのブラウザとクッキーを共有します（`request` fixture や `playwright.request.newContext()` は共有しません）。
  - クッキーをまだ持っていないときは、APIの応答でクッキーが渡されます。先に画面を1回開いておくと確実です。
- **応答の遅れ**：すべてのAPIは、わざと遅れて返ります（既定で0.2〜0.8秒。採点では幅を変えます）。注文の確定（`POST /api/orders`）は、さらに約1秒かかります。
- **エラー**：エラーのときは、次の形で返します。`message` は、画面に出す文言と同じです。

  ```json
  { "error": "not_found", "message": "注文が見つかりません" }
  ```

  | 状態 | `error` の例                         | いつ                                                      |
  | ---- | ------------------------------------ | --------------------------------------------------------- |
  | 400  | `invalid_request`                    | 送ったデータの形がおかしい（知らない項目の値、数量0など） |
  | 404  | `not_found`                          | ない商品・注文、知らない `/api/` のURL                    |
  | 409  | `not_cancellable` など               | 今の状態ではできない操作                                  |
  | 422  | `invalid_shipping`、`coupon_invalid` | 入力の誤り、使えないクーポン                              |

## 一覧

| メソッドとURL                    | すること                         |
| -------------------------------- | -------------------------------- |
| `GET /api/products`              | 商品を探す                       |
| `GET /api/products/:id`          | 商品を1つ取る                    |
| `GET /api/categories`            | カテゴリの一覧                   |
| `POST /api/cart/quote`           | カートの金額の内訳を計算する     |
| `POST /api/cart/coupon`          | クーポンを適用した金額を計算する |
| `POST /api/orders`               | 注文する                         |
| `GET /api/orders`                | 注文の一覧（新しい順）           |
| `GET /api/orders/:id`            | 注文を1つ取る                    |
| `POST /api/orders/:id/cancel`    | 注文をキャンセルする             |
| `POST /api/shop/orders/:id/ship` | 店側の操作：注文を発送済みにする |

## 商品

### `GET /api/products`

クエリ（どれも省略できます）：

| 名前                   | 値                                                                     |
| ---------------------- | ---------------------------------------------------------------------- |
| `q`                    | 商品名に含まれる言葉（英字の大文字小文字は区別しない）                 |
| `category`             | カテゴリのID。複数なら `category=light&category=camp`                  |
| `minPrice`、`maxPrice` | 価格の下限・上限（どちらも含む）。0以上の整数                          |
| `inStock`              | `true` なら在庫0の品を除く                                             |
| `sort`                 | `recommended`（おすすめ順、既定）、`price_asc`、`price_desc`、`newest` |

応答（200）：

```json
{
  "items": [
    {
      "id": 7,
      "name": "寝袋",
      "category": "camp",
      "categoryName": "野営",
      "price": 5000,
      "stock": 6,
      "recommendScore": 92,
      "registeredAt": "2026-05-17",
      "description": "冬の山でも眠れる、厚手の寝袋。"
    }
  ],
  "total": 1
}
```

`stock` は、その識別子での今の在庫数です（注文すると減り、キャンセルすると戻ります）。

### `GET /api/products/:id`

商品1つを、上の `items` の1件と同じ形で返します。ない商品は404。

### `GET /api/categories`

```json
{
  "items": [
    { "id": "light", "name": "灯り" },
    { "id": "camp", "name": "野営" }
  ]
}
```

（実際は5件：`light` 灯り、`camp` 野営、`food` 食料、`tool` 道具、`map` 地図・本）

## カートの金額

カートはブラウザの `localStorage` にあり、サーバーは持っていません。金額を計算するときは、中身を毎回まるごと送ります。

### `POST /api/cart/quote`

```json
{
  "items": [{ "productId": 4, "quantity": 1 }],
  "couponCode": "WELCOME10",
  "paymentMethod": "cod"
}
```

- `items`：1〜50行。`quantity` は1〜10の整数。
- `couponCode`、`paymentMethod`（`cod` 代金引換、`konbini` コンビニ払い、`bank` 銀行振込）は省略できます。

応答（200）：

```json
{
  "lines": [
    {
      "productId": 4,
      "name": "ヘッドライト",
      "price": 1985,
      "quantity": 1,
      "lineTotal": 1985,
      "stock": 8
    }
  ],
  "subtotal": 1985,
  "coupon": { "code": "WELCOME10", "description": "小計の10%引き", "discount": 198 },
  "discount": 198,
  "discountedSubtotal": 1787,
  "shipping": 500,
  "paymentFee": 330,
  "total": 2617,
  "couponRemoved": null
}
```

適用していたクーポンが使えなくなっていたら（小計が条件を下回ったなど）、クーポンを外して計算し、`couponRemoved` に `{ "code": "...", "message": "..." }` を入れます。

### `POST /api/cart/coupon`

```json
{ "items": [{ "productId": 4, "quantity": 1 }], "code": "WELCOME10" }
```

使えるクーポンなら、`/api/cart/quote` と同じ形の金額を返します（200）。使えないときは422（`coupon_invalid`。例「このクーポンは有効期限が切れています」）。

## 注文

### `POST /api/orders`

```json
{
  "items": [{ "productId": 4, "quantity": 1 }],
  "couponCode": "WELCOME10",
  "paymentMethod": "bank",
  "shipping": {
    "name": "冒険 花子",
    "postalCode": "123-4567",
    "prefecture": "東京都",
    "address": "はじまりの村1-2-3",
    "phone": "090-1234-5678"
  }
}
```

- `couponCode` は省略できます。それ以外は必須です。
- お届け先の決まり（郵便番号は7桁、電話番号は10〜11桁など）は、画面の入力チェックと同じです。

応答（201）：作った注文（次の `GET /api/orders/:id` と同じ形）。注文番号は `SC-0003` から順に振られます（`SC-0001`・`SC-0002` はサンプル注文）。注文すると、その識別子の在庫が減ります。

失敗：

| 状態 | `error`            | いつ                                                                                                                      |
| ---- | ------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| 422  | `invalid_shipping` | お届け先の誤り。`fields` に欄ごとの理由（例 `{ "postalCode": "郵便番号は7桁の数字で入力してください（例：123-4567）" }`） |
| 409  | `out_of_stock`     | 在庫が足りない                                                                                                            |
| 409  | `coupon_invalid`   | クーポンが使えない                                                                                                        |

### `GET /api/orders`

```json
{
  "items": [
    {
      "id": "SC-0003",
      "orderedAt": "2026-12-06T17:51:17+09:00",
      "status": "accepted",
      "total": 2815
    },
    {
      "id": "SC-0002",
      "orderedAt": "2026-11-15T19:30:00+09:00",
      "status": "shipped",
      "total": 13130
    },
    {
      "id": "SC-0001",
      "orderedAt": "2026-11-01T10:00:00+09:00",
      "status": "shipped",
      "total": 3980
    }
  ]
}
```

`status` は `accepted`（受付済み）、`shipped`（発送済み）、`cancelled`（キャンセル済み）のどれかです。

### `GET /api/orders/:id`

```json
{
  "id": "SC-0003",
  "orderedAt": "2026-12-06T17:51:17+09:00",
  "status": "accepted",
  "payment": "cod",
  "shipping": {
    "name": "冒険 花子",
    "postalCode": "123-4567",
    "prefecture": "東京都",
    "address": "はじまりの村1-2-3",
    "phone": "090-1234-5678"
  },
  "amounts": {
    "lines": [
      { "productId": 4, "name": "ヘッドライト", "price": 1985, "quantity": 1, "lineTotal": 1985 }
    ],
    "subtotal": 1985,
    "coupon": null,
    "discount": 0,
    "discountedSubtotal": 1985,
    "shipping": 500,
    "paymentFee": 330,
    "total": 2815
  },
  "cancellable": true
}
```

- `cancellable`：キャンセルできるかどうか。**サーバーが決めます**（受付済みの注文だけ `true`）。画面は、これが `true` のときだけ「キャンセルする」を出します。
- ほかの識別子の注文は見えません（404）。

### `POST /api/orders/:id/cancel`

本文は空でかまいません。キャンセルできれば、キャンセル済みになった注文を返します（200）。在庫は戻ります。キャンセルできない注文（発送済み、キャンセル済み）は409（`not_cancellable`、「この注文はキャンセルできません」）。

### `POST /api/shop/orders/:id/ship`（店側の操作）

受付済みの注文を、発送済みにします。本文は空でかまいません。発送済みになった注文を返します（200）。受付済みでない注文は409（`not_shippable`）。

> **練習用に、認証なしで公開している店側の操作です。** 実際のお店では、店員だけが使えるよう認証が必要です。画面はありません。「発送済みの注文」をテストの準備で作るために使ってください。

---

この仕様書は [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.ja) で提供します。全文とほかの部分の扱いは [LICENSE.md](../../LICENSE.md) を見てください。
