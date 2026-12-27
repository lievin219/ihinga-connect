import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { hub, listing, order } from "./fixtures";
import { mockApi, renderWithProviders, signIn } from "./helpers";

describe("group buying", () => {
  test("a buyer starts a group order from a harvest", async () => {
    signIn("customer");
    const created = order();
    const calls = mockApi({
      [`GET /api/crops/${listing.id}`]: { listing },
      "GET /api/group-orders": { items: [] },
      "GET /api/hubs": { items: [hub] },
      "POST /api/group-orders": { status: 201, body: { order: created } },
      [`GET /api/group-orders/${created.id}`]: { order: { ...created, myParticipation: { quantity: "100", goodsAmountRwf: "25000", transportShareRwf: null, amountDueRwf: null, status: "joined" } } },
    });
    renderWithProviders(<App />, { path: `/market/listings/${listing.id}` });
    await userEvent.type(await screen.findByLabelText("Quantity (kg)"), "100");
    await screen.findByRole("option", { name: "Nyabugogo hub (Nyarugenge)" });
    await userEvent.selectOptions(screen.getByLabelText("Delivery hub"), hub.id);
    expect(screen.getByText("25,000 RWF")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Start group order" }));

    expect(await screen.findByText(/The farmer has not confirmed yet/)).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ listingId: listing.id, quantity: "100", hubId: hub.id });
  });

  test("farmers do not see the order form on a harvest", async () => {
    signIn("farmer");
    mockApi({ [`GET /api/crops/${listing.id}`]: { listing } });
    renderWithProviders(<App />, { path: `/market/listings/${listing.id}` });
    expect(await screen.findByText("Fresh from Kinigi.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start group order" })).not.toBeInTheDocument();
  });

  test("a buyer pays their share and then sees the delivery code", async () => {
    signIn("customer");
    let paid = false;
    const awaiting = order({ status: "awaiting_payment", transportCostRwf: "8000", distanceKm: "95", paymentDueAt: "2026-12-02T10:00:00Z" });
    const calls = mockApi({
      [`GET /api/group-orders/${awaiting.id}`]: () => ({
        order: paid
          ? { ...awaiting, status: "ready_for_pickup", myParticipation: { quantity: "100", goodsAmountRwf: "25000", transportShareRwf: "8000", amountDueRwf: "33000", status: "paid", deliveryCode: "482913" } }
          : { ...awaiting, myParticipation: { quantity: "100", goodsAmountRwf: "25000", transportShareRwf: "8000", amountDueRwf: "33000", status: "joined" } },
      }),
      [`POST /api/group-orders/${awaiting.id}/pay`]: { status: 202, body: { payment: { id: "pay-1", status: "pending", provider: "mock", amountRwf: "33000" } } },
      "POST /api/payments/pay-1/simulate": () => {
        paid = true;
        return { payment: { id: "pay-1", status: "succeeded", provider: "mock", amountRwf: "33000" } };
      },
    });
    renderWithProviders(<App />, { path: `/orders/${awaiting.id}` });
    await userEvent.click(await screen.findByRole("button", { name: "Pay 33,000 RWF" }));
    expect(await screen.findByText(/Approve the payment on your phone/)).toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith("/pay"))!.body).toEqual({});

    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByText("482913")).toBeInTheDocument();
  });

  test("the farmer confirms an open order", async () => {
    signIn("farmer", { id: "farmer-1" });
    let confirmed = false;
    const open = order({
      participants: [{ id: "p1", buyer: { id: "b1", fullName: "School of Kinigi", district: "Musanze" }, quantity: "100", goodsAmountRwf: "25000", transportShareRwf: null, status: "joined", joinedAt: "", paidAt: null }],
    });
    const calls = mockApi({
      [`GET /api/group-orders/${open.id}`]: () => ({ order: confirmed ? { ...open, status: "awaiting_payment" } : open }),
      [`POST /api/group-orders/${open.id}/confirm`]: () => {
        confirmed = true;
        return { order: open };
      },
    });
    renderWithProviders(<App />, { path: `/orders/${open.id}` });
    expect(await screen.findByText("School of Kinigi")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Confirm order" }));
    await waitFor(() => expect(screen.getByText("Waiting for payment")).toBeInTheDocument());
    expect(calls.some((c) => c.path.endsWith("/confirm"))).toBe(true);
  });
});
