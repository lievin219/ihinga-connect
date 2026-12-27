import { useEffect, useSyncExternalStore } from "react";
import { api, loadSession } from "../../api/client";

let count = 0;
const listeners = new Set<() => void>();

function set(next: number) {
  count = next;
  listeners.forEach((listener) => listener());
}

export async function refreshUnreadCount() {
  if (!loadSession()) {
    set(0);
    return;
  }
  try {
    const result = await api<{ unreadCount: number }>("/api/notifications", { query: { unread: true, limit: 1 } });
    set(result.unreadCount);
  } catch {
    // Keep the last known count when offline.
  }
}

const POLL_MS = 60_000;

/** Unread notifications for the signed-in user, refreshed every minute while signed in. */
export function useUnreadCount(signedIn: boolean) {
  useEffect(() => {
    if (!signedIn) {
      set(0);
      return undefined;
    }
    refreshUnreadCount();
    const timer = window.setInterval(refreshUnreadCount, POLL_MS);
    return () => window.clearInterval(timer);
  }, [signedIn]);

  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => count,
  );
}
