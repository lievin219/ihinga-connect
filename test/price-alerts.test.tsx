import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { districts } from "./fixtures";
import { mockApi, renderWithProviders, signIn } from "./helpers";

describe("price alerts", () => {
  test("a farmer creates an alert for a rising price in their district", async () => {
    signIn("farmer", { district: "Musanze" });
    let items: unknown[] = [];
    const calls = mockApi({
      "GET /api/districts": districts,
      "GET /api/market/alerts": () => ({ items }),
      "POST /api/market/alerts": ({ body }) => {
        items = [{ id: "a1", ...(body as object), targetPricePerKgRwf: "800.00", isActive: true, lastTriggeredAt: null, lastTriggeredPriceRwf: null }];
        return { status: 201, body: { alert: items[0] } };
      },
    });
    renderWithProviders(<App />, { path: "/market/alerts" });
    expect(await screen.findByText("No price alerts yet.")).toBeInTheDocument();
    expect(screen.getByLabelText("Text me when the price")).toHaveValue("above");
    await userEvent.type(screen.getByLabelText("Crop"), "Beans");
    await userEvent.type(screen.getByLabelText("Price per kg (RWF)"), "800");
    await waitFor(() => expect(screen.getByLabelText("District")).toHaveValue("Musanze"));
    await userEvent.click(screen.getByRole("button", { name: "Create alert" }));
    expect(await screen.findByText(/When Beans rises to 800/)).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ cropName: "Beans", district: "Musanze", direction: "above", targetPricePerKgRwf: "800" });
  });

  test("buyers default to falling prices; alerts can be turned off and deleted", async () => {
    signIn("customer");
    let alert = { id: "a1", cropName: "Tomatoes", district: null, direction: "below", targetPricePerKgRwf: "300.00", isActive: true, lastTriggeredAt: "2026-12-20T08:00:00Z", lastTriggeredPriceRwf: "280.00" };
    let deleted = false;
    const calls = mockApi({
      "GET /api/districts": districts,
      "GET /api/market/alerts": () => ({ items: deleted ? [] : [alert] }),
      "PATCH /api/market/alerts/a1": ({ body }) => { alert = { ...alert, ...(body as object) }; return { alert }; },
      "DELETE /api/market/alerts/a1": () => { deleted = true; return { status: 204, body: null }; },
    });
    renderWithProviders(<App />, { path: "/market/alerts" });
    expect(await screen.findByText(/When Tomatoes falls to 300/)).toBeInTheDocument();
    expect(screen.getByLabelText("Text me when the price")).toHaveValue("below");
    expect(screen.getByText(/Last alert: 280/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Turn off" }));
    expect(await screen.findByText("Off")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("No price alerts yet.")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "PATCH")!.body).toEqual({ isActive: false });
  });

  test("the prices page links to alerts for signed-in users", async () => {
    signIn("farmer");
    mockApi({ "GET /api/districts": districts, "GET /api/market/prices": { official: [], listings: [] } });
    renderWithProviders(<App />, { path: "/market/prices" });
    expect(await screen.findByRole("link", { name: "Set a price alert" })).toHaveAttribute("href", "/market/alerts");
  });
});
