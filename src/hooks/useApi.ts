import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, buildPath, loadSession, OfflineError, type Query } from "../api/client";
import { useI18n, type Translate } from "../i18n";
import { useToast } from "../components/Toast";

const CACHE_PREFIX = "ihinga.cache.";
const MAX_CACHE_ENTRIES = 60;

function cacheKey(path: string) {
  // Cached data belongs to one account so a shared phone never shows another user's data.
  return `${CACHE_PREFIX}${loadSession()?.user.id ?? "guest"}:${path}`;
}

function readCache<T>(path: string): T | undefined {
  try {
    const raw = localStorage.getItem(cacheKey(path));
    return raw ? (JSON.parse(raw).data as T) : undefined;
  } catch {
    return undefined;
  }
}

function writeCache(path: string, data: unknown) {
  try {
    localStorage.setItem(cacheKey(path), JSON.stringify({ at: Date.now(), data }));
    const keys = Object.keys(localStorage).filter((key) => key.startsWith(CACHE_PREFIX));
    if (keys.length > MAX_CACHE_ENTRIES) {
      const oldest = keys
        .map((key) => ({ key, at: JSON.parse(localStorage.getItem(key) ?? "{}").at ?? 0 }))
        .sort((a, b) => a.at - b.at)
        .slice(0, keys.length - MAX_CACHE_ENTRIES);
      oldest.forEach(({ key }) => localStorage.removeItem(key));
    }
  } catch {
    // Storage full or unavailable: the app still works online.
  }
}

export function clearApiCache() {
  Object.keys(localStorage)
    .filter((key) => key.startsWith(CACHE_PREFIX))
    .forEach((key) => localStorage.removeItem(key));
}

export function errorMessage(error: unknown, t: Translate) {
  if (error instanceof OfflineError) return t("state.offlineAction");
  if (error instanceof ApiError) {
    if (error.status === 403) return t("state.forbidden");
    if (error.status >= 500) return t("error.generic");
    return error.message;
  }
  return t("error.generic");
}

export interface ApiState<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  /** True when offline and showing data saved earlier. */
  stale: boolean;
  reload: () => void;
  setData: (data: T) => void;
}

/** Loads a GET endpoint. Pass null to skip. Successful responses are kept for offline use. */
export function useApi<T>(path: string | null, query?: Query): ApiState<T> {
  const fullPath = path ? buildPath(path, query) : null;
  const [data, setData] = useState<T | undefined>(() => (fullPath ? readCache<T>(fullPath) : undefined));
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(Boolean(fullPath));
  const [stale, setStale] = useState(false);
  const [version, setVersion] = useState(0);
  const latest = useRef(fullPath);
  latest.current = fullPath;

  useEffect(() => {
    if (!fullPath) {
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    api<T>(fullPath, { signal: controller.signal })
      .then((result) => {
        if (latest.current !== fullPath) return;
        setData(result);
        setStale(false);
        writeCache(fullPath, result);
      })
      .catch((caught) => {
        if (controller.signal.aborted || latest.current !== fullPath) return;
        const cached = caught instanceof OfflineError ? readCache<T>(fullPath) : undefined;
        if (cached !== undefined) {
          setData(cached);
          setStale(true);
        } else {
          setData(undefined);
          setError(caught);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted && latest.current === fullPath) setLoading(false);
      });
    return () => controller.abort();
  }, [fullPath, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { data, error, loading, stale, reload, setData };
}

/** Runs a change (POST, PATCH...) and keeps its pending state and translated error. */
export interface ActionOptions {
  /** Confirmation shown as a toast when the action succeeds. */
  success?: string;
}

export function useAction() {
  const { t } = useI18n();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async <R,>(action: () => Promise<R>, options: ActionOptions = {}): Promise<R | undefined> => {
    setPending(true);
    setError(null);
    try {
      const result = await action();
      if (options.success) toast(options.success, "success");
      return result;
    } catch (caught) {
      setError(errorMessage(caught, t));
      return undefined;
    } finally {
      setPending(false);
    }
  }, [t, toast]);

  return { run, pending, error, setError };
}
