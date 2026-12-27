import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { districts } from "./fixtures";
import { mockApi, renderWithProviders, signIn } from "./helpers";

const product = { id: "55555555-5555-4555-8555-555555555555", name: "DAP fertilizer", category: "fertilizer", unit: "50 kg bag" };
const offer = {
  id: "66666666-6666-4666-8666-666666666666", product,
  seller: { userId: "seller-1", businessName: "Agro Musanze", district: "Musanze" },
  priceRwf: "32000", stockQuantity: "40", bulkMinQuantity: "10", bulkPriceRwf: "29000", isActive: true, updatedAt: "",
};
function inputOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: "77777777-7777-4777-8777-777777777777", status: "open", product,
    seller: { userId: "seller-1", businessName: "Agro Musanze", district: "Musanze", address: "Near the market" },
    district: "Musanze", memberCount: 2, totalQuantity: "6",
    pricing: { regularPriceRwf: "32000", bulkMinQuantity: "10", bulkPriceRwf: "29000", bulkReached: false, quantityToBulk: "4.000", unitPriceRwf: null },
    closesAt: null, cancelReason: null, createdAt: "",
    ...overrides,
  };
}

describe("farm inputs", () => {
  test("farmers see subsidized prices for their district", async () => {
    signIn("farmer");
    const calls = mockApi({
      "GET /api/districts": districts,
      "GET /api/inputs/prices": { district: "Musanze", items: [{ product, priceRwf: "25000", season: "2026B", scope: "district", validFrom: "2026-03-01", validTo: null, source: null }] },
    });
    renderWithProviders(<App />, { path: "/inputs" });
    expect(await screen.findByText("25,000 RWF per 50 kg bag")).toBeInTheDocument();
    expect(screen.getByText(/District price/)).toBeInTheDocument();
    expect(calls.find((c) => c.path.startsWith("/api/inputs/prices"))!.path).toContain("district=Musanze");
  });

  test("a farmer starts a group order from a seller's offer", async () => {
    signIn("farmer");
    const calls = mockApi({
      "GET /api/districts": districts,
      "GET /api/inputs/prices": { district: "Musanze", items: [] },
      "GET /api/inputs/products": { items: [product] },
      "GET /api/inputs/offers": { items: [offer] },
      "POST /api/inputs/group-orders": { status: 201, body: { order: inputOrder() } },
      [`GET /api/inputs/group-orders/${inputOrder().id}`]: { order: inputOrder({ myMembership: { id: "m1", quantity: "2", status: "joined", amountDueRwf: null } }) },
    });
    renderWithProviders(<App />, { path: "/inputs" });
    await userEvent.click(await screen.findByRole("tab", { name: "Where to buy" }));
    expect(await screen.findByText("29,000 RWF each when buying 10 or more")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Start a group order" }));
    await userEvent.type(screen.getByLabelText("Quantity (50 kg bag)"), "2");
    await userEvent.click(screen.getByRole("button", { name: "Start a group order" }));
    expect(await screen.findByText("4 50 kg bag more to reach the bulk price")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ offerId: offer.id, quantity: "2" });
  });

  test("the seller confirms, marks ready and records collection", async () => {
    signIn("input_seller", { id: "seller-1" });
    let status = "open";
    const members = [{ id: "m1", farmerId: "f1", fullName: "Alice Farmer", quantity: "6", status: "joined" }];
    const calls = mockApi({
      [`GET /api/inputs/group-orders/${inputOrder().id}`]: () => ({ order: inputOrder({ status, members }) }),
      [`POST /api/inputs/group-orders/${inputOrder().id}/confirm`]: () => { status = "confirmed"; return { order: {} }; },
      [`POST /api/inputs/group-orders/${inputOrder().id}/ready`]: () => { status = "ready"; return { order: {} }; },
      [`POST /api/inputs/group-orders/${inputOrder().id}/members/m1/collected`]: { order: {} },
    });
    renderWithProviders(<App />, { path: `/inputs/group-orders/${inputOrder().id}` });
    await userEvent.click(await screen.findByRole("button", { name: "Confirm order" }));
    await userEvent.click(await screen.findByRole("button", { name: "Mark ready to collect" }));
    await userEvent.click(await screen.findByRole("button", { name: "Collected" }));
    await waitFor(() => expect(calls.some((c) => c.path.endsWith("/members/m1/collected"))).toBe(true));
  });

  test("a new seller registers their shop", async () => {
    signIn("input_seller");
    const calls = mockApi({
      "GET /api/districts": districts,
      "GET /api/inputs/sellers/me": { status: 404, body: { error: "You have not created a seller profile yet." } },
      "PUT /api/inputs/sellers/me": ({ body }) => ({ profile: { ...(body as object), userId: "s", verificationStatus: "pending", verificationNote: null, reviewedAt: null } }),
    });
    renderWithProviders(<App />, { path: "/inputs/shop" });
    await userEvent.type(await screen.findByLabelText("Business name"), "Agro Musanze");
    await userEvent.type(screen.getByLabelText("Licence number"), "RAB-123");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/Shop details saved/)).toBeInTheDocument();
    expect(calls.find((c) => c.method === "PUT")!.body).toEqual({ businessName: "Agro Musanze", licenseNumber: "RAB-123", district: "Musanze" });
  });
});
