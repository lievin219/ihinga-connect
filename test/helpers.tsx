import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { saveSession, type Role, type User } from "../src/api/client";
import { AuthProvider } from "../src/auth/AuthContext";
import { I18nProvider } from "../src/i18n";

export interface MockCall {
  method: string;
  path: string;
  body: unknown;
  authorization?: string;
}

type Handler = (call: MockCall) => { status?: number; body?: unknown } | unknown;

/**
 * Replaces fetch with a router: keys are "METHOD /path" (query string ignored).
 * A handler returns a body, or { status, body } to control the status, or a promise of either.
 */
export function mockApi(routes: Record<string, Handler | object>) {
  const calls: MockCall[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const method = init?.method ?? "GET";
    // Photos are sent as a Blob; record their type and size instead of parsing them.
    const body = init?.body instanceof Blob
      ? { blobType: init.body.type, blobSize: init.body.size }
      : init?.body ? JSON.parse(String(init.body)) : undefined;
    const authorization = (init?.headers as Record<string, string> | undefined)?.Authorization;
    const call = { method, path: url.pathname + url.search, body, authorization };
    calls.push(call);
    const route = routes[`${method} ${url.pathname}`];
    if (route === undefined) {
      return new Response(JSON.stringify({ error: `No mock for ${method} ${url.pathname}` }), {
        status: 404, headers: { "Content-Type": "application/json" },
      });
    }
    // A handler may return a promise to hold the response back (to test loading and saving states).
    const result = await (typeof route === "function" ? (route as Handler)(call) : route);
    const wrapped = result && typeof result === "object" && "status" in result && "body" in result
      ? result as { status: number; body: unknown }
      : { status: 200, body: result };
    if (wrapped.status === 204) return new Response(null, { status: 204 });
    return new Response(JSON.stringify(wrapped.body ?? {}), {
      status: wrapped.status, headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

let counter = 0;

export function signIn(role: Role, overrides: Partial<User> = {}): User {
  counter += 1;
  const user: User = {
    id: `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`,
    fullName: `Test ${role}`,
    phone: `+25078800${String(counter).padStart(4, "0")}`,
    email: `${role}${counter}@example.com`,
    district: "Musanze",
    sector: null,
    preferredLanguage: "en",
    role,
    emailVerified: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
  saveSession({ accessToken: "test-token", expiresAt: Date.now() + 600_000, user });
  localStorage.setItem("ihinga.language", user.preferredLanguage);
  return user;
}

export function renderWithProviders(ui: ReactElement, { path = "/", language = "en" }: { path?: string; language?: "en" | "rw" } = {}) {
  if (!localStorage.getItem("ihinga.language")) localStorage.setItem("ihinga.language", language);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <I18nProvider>
        <AuthProvider>{ui}</AuthProvider>
      </I18nProvider>
    </MemoryRouter>,
  );
}
