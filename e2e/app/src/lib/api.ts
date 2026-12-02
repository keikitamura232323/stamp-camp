// 手元のAPIサーバーとの通信。お店のルール（検索、金額など）はサーバーが決める。

export type CategoryId = "light" | "camp" | "food" | "tool" | "map";

export type Product = {
  id: number;
  name: string;
  category: CategoryId;
  categoryName: string;
  price: number;
  stock: number;
  recommendScore: number;
  registeredAt: string;
  description: string;
};

export type ProductList = { items: Product[]; total: number };

export class NotFoundError extends Error {}

export async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, {
    signal: signal ?? null,
    headers: { accept: "application/json" },
  });
  if (res.status === 404) throw new NotFoundError(path);
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return (await res.json()) as T;
}
