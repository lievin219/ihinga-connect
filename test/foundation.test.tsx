import { screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { api, ApiError, buildPath, loadSession, OfflineError } from "../src/api/client";
import { App } from "../src/App";
import { useApi } from "../src/hooks/useApi";
import { translate } from "../src/i18n";
import { formatDate, formatRwf } from "../src/lib/format";
import { mockApi, renderWithProviders, signIn } from "./helpers";

describe("api client", () => {
  test("builds query strings without empty values", () => {
    expect(buildPath("/api/crops", { search: "beans", district: "", limit: 20, maxPrice: undefined })).toBe(
      "/api/crops?search=beans&limit=20",
    );
  });

  test("sends the bearer token and reads the API's error message", async () => {
    signIn("farmer");
    const calls = mockApi({ "POST /api/crops": { status: 400, body: { error: "cropName is required." } } });
    await expect(api("/api/crops", { method: "POST", body: {} })).rejects.toMatchObject({
      status: 400, message: "cropName is required.",
    });
    expect(calls[0].body).toEqual({});
    const init = vi.mocked(fetch).mock.calls[0][1]!;
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
  });

  test("a rejected token ends the session", async () => {
    signIn("farmer");
    mockApi({ "GET /api/auth/me": { status: 401, body: { error: "Invalid token" } } });
    await expect(api("/api/auth/me")).rejects.toBeInstanceOf(ApiError);
    expect(loadSession()).toBeNull();
  });

  test("network failures become OfflineError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(api("/api/crops")).rejects.toBeInstanceOf(OfflineError);
  });
});

describe("translations and formatting", () => {
  test("Kinyarwanda is used, English fills gaps, variables are replaced", () => {
    expect(translate("rw", "nav.signIn")).toBe("Injira");
    expect(translate("en", "home.welcome", { name: "Aline" })).toBe("Welcome, Aline");
    expect(translate("rw", "missing.key")).toBe("missing.key");
  });

  test("money is whole francs and calendar dates do not shift", () => {
    expect(formatRwf("12500.40", "en")).toBe("12,500 RWF");
    expect(formatDate("2026-03-01", "en")).toContain("2026");
    expect(formatDate("2026-03-01", "en")).toContain("1");
  });
});

function Districts() {
  const state = useApi<{ items: Array<{ name: string }> }>("/api/districts");
  if (state.loading && !state.data) return <p>loading</p>;
  return <p>{state.stale ? "stale " : ""}{state.data?.items.map((d) => d.name).join(",")}</p>;
}

describe("offline data", () => {
  test("data loaded once is shown again when the network is gone", async () => {
    mockApi({ "GET /api/districts": { items: [{ name: "Musanze" }, { name: "Huye" }] } });
    const first = renderWithProviders(<Districts />);
    expect(await screen.findByText("Musanze,Huye")).toBeInTheDocument();
    first.unmount();

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    renderWithProviders(<Districts />);
    expect(await screen.findByText("stale Musanze,Huye")).toBeInTheDocument();
  });
});

describe("app shell", () => {
  test("guests see the welcome and sign-in links in their language", async () => {
    localStorage.setItem("ihinga.language", "rw");
    renderWithProviders(<App />);
    expect(screen.getByRole("heading", { name: "Ubuhinzi bworoshye" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Injira" }).length).toBeGreaterThan(0);
  });

  test("unknown pages show not found", async () => {
    renderWithProviders(<App />, { path: "/nowhere" });
    await waitFor(() => expect(screen.getByText("This page does not exist.")).toBeInTheDocument());
  });
});
