export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Calls the Wattify api on this origin: GET without a body, POST with one, unless `method` says otherwise. */
export async function api<T>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const res = await fetch(
    `/api${path}`,
    body === undefined
      ? { method }
      : { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
  );
  if (!res.ok) {
    // Errors from the api are JSON; a proxy failure may not be.
    const error = await res.json().catch(() => null);
    throw new ApiError(res.status, error?.message ?? res.statusText);
  }
  // 202 and 204 come without a body.
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
