import type { Actor } from "../shared/actor";

/** A failed API call, carrying the server's `{ error: { code, message } }`. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** The signed-in User and their Business (GET /api/me). */
export type Me = Actor;

/** Calls the Freeflow API on the same domain, sending the session cookie. */
export async function api<T = void>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  let response: Response;
  try {
    // A file is sent as it is, as CSV; anything else as JSON.
    const file = options.body instanceof Blob ? options.body : undefined;
    const json = options.body === undefined || file ? undefined : JSON.stringify(options.body);
    response = await fetch(`/api${path}`, {
      method: options.method ?? "GET",
      headers: options.body === undefined ? undefined : { "Content-Type": file ? "text/csv" : "application/json" },
      body: file ?? json,
      credentials: "same-origin",
      signal: options.signal,
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError(0, "network_error", "Can't reach Freeflow. Check your connection and try again.");
  }

  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const error = payload?.error;
    throw new ApiError(
      response.status,
      error?.code ?? "unknown_error",
      error?.message ?? "Something went wrong. Please try again.",
      error?.fields ?? {},
    );
  }
  return payload as T;
}
