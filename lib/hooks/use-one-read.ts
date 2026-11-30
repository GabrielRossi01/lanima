"use client";

import { useEffect, useState } from "react";

export type OneRead<T> = { status: "loading" } | { status: "failed" } | { status: "done"; data: T };

/**
 * A read made once, outside the query cache, again whenever `key` changes. For the invite pages:
 * signed out, AuthProvider clears the query cache (once the session is known and once the saved
 * lists are restored), and a query caught in it never finished.
 */
export function useOneRead<T>(key: string, ready: boolean, read: () => Promise<T>): OneRead<T> {
  const [result, setResult] = useState<{ key: string; state: OneRead<T> } | null>(null);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    read().then(
      (data) => live && setResult({ key, state: { status: "done", data } }),
      () => live && setResult({ key, state: { status: "failed" } }),
    );
    return () => {
      live = false;
    };
    // `read` is a new function each render; `key` says when the read changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);
  return result?.key === key ? result.state : { status: "loading" };
}
