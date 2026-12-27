import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { App } from "../src/App";
import { mockApi, renderWithProviders, signIn } from "./helpers";

const districts = { items: [{ name: "Musanze", province: "Northern" }, { name: "Huye", province: "Southern" }] };

export const listing = {
  id: "11111111-1111-4111-8111-111111111111",
  cropName: "Irish potatoes",
  quantityAvailable: "400.000",
  unit: "kg",
  unitWeightKg: "1.000",
  pricePerUnitRwf: "250.00",
  qualityGrade: "A",
  availableFrom: "2026-01-01",
  isAvailable: true,
  isPerishable: false,
  description: "Fresh from Kinigi.",
  cooperativeId: null,
  location: { district: "Musanze", province: "Northern", sector: "Kinigi" },
  farmer: { id: "farmer-1", fullName: "Jean Habimana", district: "Musanze" },
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

describe("market", () => {
  test("anyone can browse and filter harvests", async () => {
    const calls = mockApi({ "GET /api/districts": districts, "GET /api/crops": { items: [listing] } });
    renderWithProviders(<App />, { path: "/market" });
    expect(await screen.findByText("Irish potatoes")).toBeInTheDocument();
    expect(screen.getByText("250 RWF per kg")).toBeInTheDocument();
    expect(screen.getByText("Grade A", { selector: ".badge" })).toBeInTheDocument();

    await userEvent.type(screen.getByRole("searchbox"), "beans");
    await userEvent.selectOptions(screen.getByLabelText("Quality"), "B");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(calls.some((c) => c.path.includes("search=beans") && c.path.includes("qualityGrade=B"))).toBe(true));
  });

  test("guests are asked to sign in before seeing contact details", async () => {
    mockApi({ "GET /api/crops/11111111-1111-4111-8111-111111111111": { listing } });
    renderWithProviders(<App />, { path: `/market/listings/${listing.id}` });
    expect(await screen.findByText("Fresh from Kinigi.")).toBeInTheDocument();
    expect(screen.getByText("Sign in to contact the farmer or order.")).toBeInTheDocument();
  });

  test("signed-in users can reveal the farmer's phone", async () => {
    signIn("customer");
    mockApi({
      [`GET /api/crops/${listing.id}`]: { listing },
      [`GET /api/crops/${listing.id}/contact`]: { contact: { fullName: "Jean Habimana", phone: "+250788000111", district: "Musanze" } },
    });
    renderWithProviders(<App />, { path: `/market/listings/${listing.id}` });
    await userEvent.click(await screen.findByRole("button", { name: "Show farmer's phone" }));
    expect(await screen.findByRole("link", { name: "+250788000111" })).toHaveAttribute("href", "tel:+250788000111");
  });

  test("a farmer posts a harvest; non-kg units ask for the weight", async () => {
    signIn("farmer");
    const calls = mockApi({
      "GET /api/districts": districts,
      "POST /api/crops": ({ body }) => ({ status: 201, body: { listing: { ...listing, ...(body as object) } } }),
      "GET /api/crops/mine": { items: [listing] },
    });
    renderWithProviders(<App />, { path: "/market/new" });
    await userEvent.type(screen.getByLabelText("Crop"), "Beans");
    await userEvent.type(screen.getByLabelText("Quantity"), "20");
    expect(screen.queryByLabelText("Kilograms per unit")).not.toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Unit"));
    await userEvent.type(screen.getByLabelText("Unit"), "bag");
    await userEvent.type(screen.getByLabelText("Kilograms per unit"), "50");
    await userEvent.type(screen.getByLabelText("Price per unit (RWF)"), "40000");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("heading", { name: "My harvests" })).toBeInTheDocument();
    const post = calls.find((c) => c.method === "POST")!;
    expect(post.body).toMatchObject({ cropName: "Beans", quantityAvailable: "20", unit: "bag", unitWeightKg: "50", pricePerUnitRwf: "40000", district: "Musanze" });
    expect(post.body).not.toHaveProperty("qualityGrade");
  });

  test("a farmer hides a harvest from buyers", async () => {
    signIn("farmer");
    const calls = mockApi({
      "GET /api/crops/mine": { items: [listing] },
      [`PATCH /api/crops/${listing.id}`]: { listing: { ...listing, isAvailable: false } },
    });
    renderWithProviders(<App />, { path: "/market/mine" });
    await userEvent.click(await screen.findByRole("button", { name: "Hide from buyers" }));
    expect(await screen.findByText("Not shown to buyers")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "PATCH")!.body).toEqual({ isAvailable: false });
  });

  test("buyers post what they want to buy", async () => {
    signIn("customer");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const calls = mockApi({
      "GET /api/districts": districts,
      "GET /api/market/requests/mine": { items: [] },
      "POST /api/market/requests": { status: 201, body: { request: {} } },
    });
    renderWithProviders(<App />, { path: "/market/requests" });
    await userEvent.type(await screen.findByLabelText("Crop"), "Maize");
    await userEvent.type(screen.getByLabelText("Quantity (kg)"), "1000");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText(/Request posted/)).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({ cropName: "Maize", quantityKg: "1000", district: "Musanze" });
    vi.useRealTimers();
  });

  test("prices show both market and Ihinga prices; officials can record one", async () => {
    signIn("government_agent");
    mockApi({
      "GET /api/districts": districts,
      "GET /api/market/prices": {
        official: [{ id: "p1", cropName: "Beans", district: "Huye", marketName: "Huye market", pricePerKgRwf: "900.00", observedOn: "2026-12-01", source: null }],
        listings: [{ cropName: "Beans", listingCount: 2, totalKg: "500", minPricePerKgRwf: "800", avgPricePerKgRwf: "850", maxPricePerKgRwf: "900" }],
      },
    });
    renderWithProviders(<App />, { path: "/market/prices" });
    expect(await screen.findByText("Huye market, Huye")).toBeInTheDocument();
    expect(screen.getByText("850 RWF")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Record a market price" })).toBeInTheDocument();
  });
});
