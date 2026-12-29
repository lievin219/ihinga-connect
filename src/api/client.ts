const BASE_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
const SESSION_KEY = "ihinga.session";

export type Role =
  | "farmer"
  | "customer"
  | "driver"
  | "input_seller"
  | "agronomist"
  | "government_agent"
  | "government"
  | "admin";

export type Language = "rw" | "en";

export interface User {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  district: string;
  sector: string | null;
  preferredLanguage: Language;
  role: Role;
  emailVerified: boolean;
  createdAt: string;
}

export interface Session {
  accessToken: string;
  expiresAt: number;
  /** Missing on sessions saved before refresh tokens existed. */
  refreshToken?: string;
  refreshExpiresAt?: number;
  user: User;
}

/** The body of login, accept-invitation and refresh responses. */
export interface SessionResponse {
  accessToken: string;
  expiresIn: number;
  refreshToken?: string;
  refreshExpiresIn?: number;
  user: User;
}

export function sessionFromResponse(result: SessionResponse): Session {
  const now = Date.now();
  return {
    accessToken: result.accessToken,
    // Leave a margin so a request never leaves with a token about to expire.
    expiresAt: now + (result.expiresIn - 30) * 1000,
    refreshToken: result.refreshToken,
    refreshExpiresAt: result.refreshExpiresIn ? now + (result.refreshExpiresIn - 60) * 1000 : undefined,
    user: result.user,
  };
}

function canRefresh(session: Session) {
  return Boolean(session.refreshToken && (session.refreshExpiresAt ?? 0) > Date.now());
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, message: string, body: unknown = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Thrown when the request never reached the server (no signal, server down). */
export class OfflineError extends Error {
  constructor() {
    super("offline");
    this.name = "OfflineError";
  }
}

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as Session;
    return session.expiresAt > Date.now() || canRefresh(session) ? session : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session | null) {
  if (session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

/** Full address of a photo: uploads are served by the API, other links are used as they are. */
export function photoSrc(url: string) {
  return url.startsWith("/uploads/") ? `${BASE_URL}${url}` : url;
}

let unauthorizedHandler: (() => void) | null = null;

/** Called when the API rejects the stored token (expired or revoked). */
export function onUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export type Query = Record<string, string | number | boolean | null | undefined>;

export function buildPath(path: string, query?: Query) {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

let refreshing: Promise<Session | null> | null = null;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function postRefresh(refreshToken: string) {
  try {
    return await fetch(`${BASE_URL}/api/auth/refresh`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    throw new OfflineError();
  }
}

/**
 * Swaps the refresh token for a new access token. Returns null when the session has ended.
 * Only one refresh runs at a time in a tab; another tab may refresh first, which the API
 * reports with 409, and then the newer session that tab saved is used.
 */
function refreshSession(stale: Session): Promise<Session | null> {
  refreshing ??= (async () => {
    try {
      const response = await postRefresh(stale.refreshToken!);
      if (response.ok) {
        const next = sessionFromResponse(await response.json() as SessionResponse);
        // Keep profile edits made while the request was out.
        const latest = loadSession();
        if (latest && latest.user.id === next.user.id) next.user = latest.user;
        saveSession(next);
        return next;
      }
      if (response.status === 409) {
        for (let attempt = 0; attempt < 5; attempt += 1) {
          const latest = loadSession();
          if (latest && latest.refreshToken !== stale.refreshToken) return latest;
          await sleep(300);
        }
      }
      if (response.status >= 500 || response.status === 429) {
        throw new ApiError(response.status, `Request failed (${response.status})`);
      }
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Returns a session whose access token is still valid, refreshing it when needed. */
async function usableSession(): Promise<Session | null> {
  const session = loadSession();
  if (!session || session.expiresAt > Date.now()) return session;
  const next = await refreshSession(session);
  if (!next) endSession();
  return next;
}

function endSession() {
  saveSession(null);
  unauthorizedHandler?.();
}

/** Ends this sign-in on the server too. Failures are ignored: the local session is cleared anyway. */
export async function revokeSession(session: Session | null) {
  if (!session?.refreshToken) return;
  try {
    await fetch(`${BASE_URL}/api/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    });
  } catch {
    // Offline: the refresh token expires on its own.
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
}

export async function api<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, signal } = options;
  let session = await usableSession();

  const send = async (current: Session | null) => {
    const headers: Record<string, string> = { Accept: "application/json" };
    // A Blob (a photo) is sent as it is, with its own type; anything else as JSON.
    const raw = body instanceof Blob;
    if (body !== undefined) headers["Content-Type"] = raw ? body.type : "application/json";
    if (current) headers.Authorization = `Bearer ${current.accessToken}`;
    try {
      return await fetch(`${BASE_URL}${buildPath(path, query)}`, {
        method,
        headers,
        body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
        signal,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new OfflineError();
    }
  };

  let response = await send(session);
  // The token may have been revoked or expired early: refresh once and try again.
  if (response.status === 401 && session && canRefresh(session)) {
    session = await refreshSession(session);
    if (session) response = await send(session);
  }

  if (response.status === 204) return undefined as T;

  let data: unknown = null;
  const type = response.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    data = await response.json().catch(() => null);
  }

  if (!response.ok) {
    if (response.status === 401 && (session || loadSession())) {
      endSession();
    }
    const message = (data as { error?: string } | null)?.error ?? `Request failed (${response.status})`;
    throw new ApiError(response.status, message, data);
  }
  return data as T;
}
