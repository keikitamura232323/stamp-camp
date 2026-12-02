import { useEffect, useState } from "react";
import { getJson, NotFoundError } from "./api.ts";

export type FetchState<T> =
  { status: "loading" } | { status: "ok"; data: T } | { status: "not_found" } | { status: "error" };

// path の結果を取る。path が変わったら前の通信は取り消し、最新の結果だけを出す。
// path が null のときは通信しない。retry() で同じ path をもう一度読み込む。
export function useFetch<T>(path: string | null): { state: FetchState<T>; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; state: FetchState<T> } | null>(null);
  const key = path === null ? null : `${attempt}:${path}`;

  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    const requestKey = `${attempt}:${path}`;
    getJson<T>(path, controller.signal).then(
      (data) => setResult({ key: requestKey, state: { status: "ok", data } }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        const status = error instanceof NotFoundError ? "not_found" : "error";
        setResult({ key: requestKey, state: { status } });
      },
    );
    return () => controller.abort();
  }, [path, attempt]);

  const state: FetchState<T> =
    result !== null && result.key === key ? result.state : { status: "loading" };
  return { state, retry: () => setAttempt((n) => n + 1) };
}
