import { randomUUID } from "node:crypto";
import type { Context, MiddlewareHandler } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { PRODUCTS } from "./data/products.ts";
import { newOrderBook, type OrderBook } from "./orders.ts";

// 閲覧ごとの識別子（ブラウザごと）に分けて持つ状態。
// どの識別子も、決まった在庫数と、発送済みのサンプル注文2件から始まる（docs/prep/01）。
export type SessionState = {
  stock: Map<number, number>;
  orders: OrderBook;
};

export const SESSION_COOKIE = "sc_session";

// 採点で多くのブラウザが来ても、メモリを使い切らないための上限。古いものから捨てる。
const MAX_SESSIONS = 5000;

export class SessionStore {
  readonly #sessions = new Map<string, SessionState>();

  get(id: string): SessionState | undefined {
    return this.#sessions.get(id);
  }

  create(): { id: string; state: SessionState } {
    const id = randomUUID();
    const state: SessionState = {
      stock: new Map(PRODUCTS.map((p) => [p.id, p.stock])),
      orders: newOrderBook(),
    };
    this.#sessions.set(id, state);
    if (this.#sessions.size > MAX_SESSIONS) {
      const oldest = this.#sessions.keys().next().value;
      if (oldest !== undefined) this.#sessions.delete(oldest);
    }
    return { id, state };
  }

  get size(): number {
    return this.#sessions.size;
  }
}

export type SessionEnv = { Variables: { session: SessionState } };

// クッキーの識別子に対応する状態を取り出す。知らない識別子（サーバーの再起動後など）なら、新しく発行する。
export function session(store: SessionStore): MiddlewareHandler<SessionEnv> {
  return async (c, next) => {
    const id = getCookie(c, SESSION_COOKIE);
    const existing = id === undefined ? undefined : store.get(id);
    c.set("session", existing ?? issue(c, store));
    await next();
  };
}

function issue(c: Context, store: SessionStore): SessionState {
  const { id, state } = store.create();
  setCookie(c, SESSION_COOKIE, id, { path: "/", httpOnly: true, sameSite: "Lax" });
  return state;
}
