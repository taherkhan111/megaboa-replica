import { useAuth } from "../store/auth";

/**
 * Thin fetch wrapper for the replica API.
 *
 * All Phase 1 endpoints (auth · businesses · reviews) go through here with a
 * bearer session token; the Vite dev server proxies `/api` to the Express
 * backend (server/index.ts). Every other phase still runs on its in-memory
 * mock and will move behind this same wrapper later.
 */

const BASE = "/api";

/** HTTP error with a status; status 0 means the server was unreachable. */
export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  init?: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown },
): Promise<T> {
  const token = useAuth.getState().session?.token ?? null;

  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method: init?.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError("Could not reach the server.", 0);
  }

  let data: unknown = null;
  let parsed = false;
  try {
    data = await res.json();
    parsed = true;
  } catch {
    /* empty / non-JSON body — handled below */
  }

  if (!res.ok) {
    const message = (data as { error?: string } | null)?.error;
    throw new ApiError(message || `Request failed (${res.status}).`, res.status);
  }
  if (!parsed) {
    // 2xx with an empty/malformed body (cut-off proxy response, stray 304…)
    // must never reach callers as `null` pretending to be data — the auth
    // store crashed the app on `businesses.length` of null once.
    throw new ApiError(`Malformed response (${res.status}).`, res.status);
  }
  return data as T;
}
