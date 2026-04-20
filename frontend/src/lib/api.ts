let accessToken: string | null = null;

export function setAccessToken(t: string | null) {
  accessToken = t;
}
export function getAccessToken() {
  return accessToken;
}

type ApiOpts = RequestInit & { body?: any };

async function doFetch(path: string, opts: ApiOpts = {}): Promise<Response> {
  const headers = new Headers(opts.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (opts.body && !(opts.body instanceof FormData) && typeof opts.body !== "string") {
    headers.set("Content-Type", "application/json");
    opts.body = JSON.stringify(opts.body);
  }
  return fetch(path, { credentials: "include", ...opts, headers });
}

export async function api<T = any>(path: string, opts: ApiOpts = {}): Promise<T> {
  let res = await doFetch(path, opts);

  // Try to refresh once on 401
  if (res.status === 401 && path !== "/auth/refresh" && path !== "/auth/login") {
    const refreshRes = await fetch("/auth/refresh", {
      method: "POST",
      credentials: "include",
    });
    if (refreshRes.ok) {
      const data = await refreshRes.json();
      accessToken = data.accessToken;
      res = await doFetch(path, opts);
    }
  }

  if (!res.ok) {
    const text = await res.text();
    let err: any;
    try { err = JSON.parse(text); } catch { err = { error: text }; }
    throw Object.assign(new Error(err.error ?? `http_${res.status}`), { status: res.status, ...err });
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
