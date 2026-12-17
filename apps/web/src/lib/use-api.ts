import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

/** GETs `path` once mounted; `reload` fetches it again. */
export function useApi<T>(path: string) {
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
  }, [reload]);

  return { data, error, reload };
}
