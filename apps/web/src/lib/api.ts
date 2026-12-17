export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Calls the Wattify api on this origin: GET without a body, POST with one. */
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(
    `/api${path}`,
    body === undefined
      ? undefined
      : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
  );
  if (!res.ok) {
    // Errors from the api are JSON; a proxy failure may not be.
    const error = await res.json().catch(() => null);
    throw new ApiError(res.status, error?.message ?? res.statusText);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}
