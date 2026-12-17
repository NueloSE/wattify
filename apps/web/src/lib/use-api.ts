import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

/** GETs `path` once mounted, and every `refreshMs` if given; `reload` fetches it again. */
export function useApi<T>(path: string, refreshMs?: number) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();

  const reload = useCallback(
    () =>
      api<T>(path).then(
        (next) => {
          setData(next);
          setError(undefined);
        },
        (e: Error) => setError(e.message),
      ),
    [path],
  );

  useEffect(() => {
    void reload();
    if (!refreshMs) return;
    const timer = setInterval(reload, refreshMs);
    return () => clearInterval(timer);
  }, [reload, refreshMs]);

  return { data, error, reload };
}
