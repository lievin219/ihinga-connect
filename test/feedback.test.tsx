import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { App } from "../src/App";
import { listing } from "./fixtures";
import { mockApi, renderWithProviders, signIn } from "./helpers";

describe("action feedback", () => {
  test("a successful action confirms itself with a toast that can be dismissed", async () => {
    signIn("farmer");
    mockApi({
      "GET /api/crops/mine": { items: [listing] },
      [`PATCH /api/crops/${listing.id}`]: { listing: { ...listing, isAvailable: false } },
    });
    renderWithProviders(<App />, { path: "/market/mine" });
    await userEvent.click(await screen.findByRole("button", { name: "Hide from buyers" }));
    const toast = await screen.findByText("Saved");
    expect(toast.closest(".toast")).toHaveAttribute("role", "status");
    await userEvent.click(within(toast.closest(".toast") as HTMLElement).getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  test("toasts go away on their own", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    signIn("farmer");
    vi.stubGlobal("confirm", () => true);
    mockApi({
      "GET /api/crops/mine": { items: [listing] },
      [`DELETE /api/crops/${listing.id}`]: { status: 204, body: null },
    });
    renderWithProviders(<App />, { path: "/market/mine" });
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Deleted")).toBeInTheDocument();
    vi.advanceTimersByTime(4500);
    await waitFor(() => expect(screen.queryByText("Deleted")).not.toBeInTheDocument());
    vi.useRealTimers();
  });

  test("a failed action shows the reason and no success toast", async () => {
    signIn("farmer");
    mockApi({
      "GET /api/crops/mine": { items: [listing] },
      [`PATCH /api/crops/${listing.id}`]: { status: 409, body: { error: "This harvest has an open order." } },
    });
    renderWithProviders(<App />, { path: "/market/mine" });
    await userEvent.click(await screen.findByRole("button", { name: "Hide from buyers" }));
    expect(await screen.findByText("This harvest has an open order.")).toBeInTheDocument();
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  test("while data loads, placeholders show and screen readers hear it is loading", async () => {
    signIn("farmer");
    let release: (value: unknown) => void = () => {};
    mockApi({ "GET /api/crops/mine": () => new Promise((resolve) => { release = resolve; }) });
    renderWithProviders(<App />, { path: "/market/mine" });
    const loading = await screen.findByText("Loading…");
    expect(loading.closest(".loading")).toHaveAttribute("aria-busy", "true");
    release({ items: [] });
    expect(await screen.findByText("Nothing here yet.")).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
  });

  test("a button shows progress while its action runs", async () => {
    signIn("admin");
    let release: (value: unknown) => void = () => {};
    mockApi({
      "GET /api/districts": { items: [] },
      "GET /api/hubs": { items: [{ id: "h1", name: "Huye market", district: "Huye", sector: null, address: null, isActive: true }] },
      "PATCH /api/hubs/h1": () => new Promise((resolve) => { release = resolve; }),
    });
    renderWithProviders(<App />, { path: "/admin/hubs" });
    await userEvent.click(await screen.findByRole("button", { name: "Close hub" }));
    const busy = await screen.findByRole("button", { name: "Saving…" });
    expect(busy).toBeDisabled();
    release({ hub: {} });
    expect(await screen.findByText("Saved")).toBeInTheDocument();
  });
});
