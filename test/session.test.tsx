import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { api, loadSession, saveSession, type User } from "../src/api/client";
import { mockApi, renderWithProviders } from "./helpers";

const user: User = {
  id: "00000000-0000-4000-8000-000000000999", fullName: "Jean Habimana", phone: "+250788000999", email: null,
  district: "Musanze", sector: null, preferredLanguage: "en", role: "farmer", emailVerified: true, createdAt: "2026-01-01T00:00:00Z",
};

function storeSession(accessExpiresIn: number) {
  saveSession({
    accessToken: "old-access", expiresAt: Date.now() + accessExpiresIn, refreshToken: "old-refresh",
    refreshExpiresAt: Date.now() + 86_400_000, user,
  });
  localStorage.setItem("ihinga.language", "en");
}

const renewed = { accessToken: "new-access", expiresIn: 900, refreshToken: "new-refresh", refreshExpiresIn: 2_592_000, user };

describe("staying signed in", () => {
  test("an expired access token is renewed before the request", async () => {
    storeSession(-1000);
    const calls = mockApi({
      "POST /api/auth/refresh": renewed,
      "GET /api/notifications": { items: [] },
    });
    await api("/api/notifications");
    expect(calls[0]).toMatchObject({ path: "/api/auth/refresh", body: { refreshToken: "old-refresh" } });
    expect(calls[1].authorization).toBe("Bearer new-access");
    expect(loadSession()).toMatchObject({ accessToken: "new-access", refreshToken: "new-refresh" });
  });

  test("a 401 triggers one refresh and the request is retried", async () => {
    storeSession(600_000);
    const calls = mockApi({
      "POST /api/auth/refresh": renewed,
      "GET /api/orders": (call) => (call.authorization === "Bearer new-access" ? { items: [] } : { status: 401, body: { error: "expired" } }),
    });
    await expect(api("/api/orders")).resolves.toEqual({ items: [] });
    expect(calls.map((c) => c.path)).toEqual(["/api/orders", "/api/auth/refresh", "/api/orders"]);
  });

  test("parallel requests share a single refresh", async () => {
    storeSession(-1000);
    const calls = mockApi({ "POST /api/auth/refresh": renewed, "GET /api/a": {}, "GET /api/b": {} });
    await Promise.all([api("/api/a"), api("/api/b")]);
    expect(calls.filter((c) => c.path === "/api/auth/refresh")).toHaveLength(1);
  });

  test("when the refresh token is refused the user is sent to sign in", async () => {
    storeSession(-1000);
    mockApi({ "POST /api/auth/refresh": { status: 401, body: { error: "ended" } } });
    renderWithProviders(<App />, { path: "/orders" });
    expect(await screen.findByText("Your session ended. Please sign in again.")).toBeInTheDocument();
    expect(loadSession()).toBeNull();
  });

  test("offline during a refresh keeps the session", async () => {
    storeSession(-1000);
    mockApi({});
    const failing = () => Promise.reject(new TypeError("Failed to fetch"));
    globalThis.fetch = failing as typeof fetch;
    await expect(api("/api/orders")).rejects.toThrow("offline");
    expect(loadSession()).not.toBeNull();
  });

  test("signing out ends the session on the server", async () => {
    storeSession(600_000);
    const calls = mockApi({ "GET /api/notifications": { items: [] }, "POST /api/auth/logout": { status: 204, body: null } });
    renderWithProviders(<App />, { path: "/" });
    await userEvent.click(screen.getByRole("button", { name: /Menu/ }));
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(calls.find((c) => c.path === "/api/auth/logout")?.body).toEqual({ refreshToken: "old-refresh" }));
    expect(loadSession()).toBeNull();
  });
});
