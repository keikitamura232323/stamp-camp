// q08 の模範解答の fixture。work/fixtures.ts に、テストの準備用の shopApi を足したもの。
// work/ に置くときは、work/fixtures.ts に shopApi を足し、shop-api.ts を work/pages/ に置いてください。
import { test as base } from "../work/fixtures.ts";
import { ShopApi } from "./pages/shop-api.ts";

type Fixtures = {
  // テストの準備用：APIで注文を作ったり、店側の「発送する」を呼んだりする
  shopApi: ShopApi;
};

export const test = base.extend<Fixtures>({
  shopApi: async ({ page }, use) => use(new ShopApi(page)),
});

export { expect } from "../work/fixtures.ts";
