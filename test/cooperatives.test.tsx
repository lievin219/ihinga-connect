import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { districts, listing, order } from "./fixtures";
import { mockApi, renderWithProviders, signIn } from "./helpers";

const coop = { id: "99999999-9999-4999-8999-999999999999", name: "Kinigi Potato Growers", district: "Musanze", registrationNumber: null, description: null, isVerified: true, memberCount: 2, createdAt: "" };
const members = [
  { userId: "manager-1", fullName: "Grace Manager", district: "Musanze", role: "manager", status: "active", joinedAt: "", phone: "+2507881" },
  { userId: "member-1", fullName: "Paul Member", district: "Musanze", role: "member", status: "active", joinedAt: "", phone: "+2507882" },
  { userId: "pending-1", fullName: "New Farmer", district: "Musanze", role: "member", status: "pending", joinedAt: null, phone: "+2507883" },
];

describe("cooperatives", () => {
  test("a farmer asks to join a cooperative", async () => {
    signIn("farmer");
    let requested = false;
    const calls = mockApi({
      [`GET /api/cooperatives/${coop.id}`]: () => ({ cooperative: coop, myMembership: requested ? { role: "member", status: "pending" } : null }),
      [`POST /api/cooperatives/${coop.id}/join`]: () => { requested = true; return { status: 202, body: { status: "pending" } }; },
    });
    renderWithProviders(<App />, { path: `/cooperatives/${coop.id}` });
    await userEvent.click(await screen.findByRole("button", { name: "Ask to join" }));
    expect(await screen.findByText("Request sent. A manager will approve you.")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "POST")).toBe(true);
  });

  test("a manager approves members and creates a shared sale from their harvests", async () => {
    signIn("farmer", { id: "manager-1" });
    const calls = mockApi({
      "GET /api/districts": districts,
      [`GET /api/cooperatives/${coop.id}`]: { cooperative: coop, myMembership: { role: "manager", status: "active" } },
      [`GET /api/cooperatives/${coop.id}/members`]: { items: members },
      [`POST /api/cooperatives/${coop.id}/members/pending-1`]: { status: 204, body: null },
      [`GET /api/cooperatives/${coop.id}/listings`]: { items: [] },
      [`POST /api/cooperatives/${coop.id}/listings`]: { status: 201, body: { listing: {} } },
    });
    renderWithProviders(<App />, { path: `/cooperatives/${coop.id}` });
    await userEvent.click(await screen.findByRole("button", { name: "Approve" }));
    await waitFor(() => expect(calls.find((c) => c.method === "POST")!.body).toEqual({ action: "approve" }));

    await userEvent.click(screen.getByRole("tab", { name: "Shared sales" }));
    await userEvent.type(await screen.findByLabelText("Crop"), "Irish potatoes");
    await userEvent.type(screen.getByLabelText("Price per unit (RWF)"), "300");
    await userEvent.type(await screen.findByLabelText("Grace Manager's quantity"), "500");
    await userEvent.type(screen.getByLabelText("Paul Member's quantity"), "250");
    expect(screen.getByText("Total: 750 kg")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Create a shared sale" }));
    expect(await screen.findByText(/Shared sale created/)).toBeInTheDocument();
    expect(calls.filter((c) => c.method === "POST").at(-1)!.body).toMatchObject({
      cropName: "Irish potatoes", unit: "kg", pricePerUnitRwf: "300", district: "Musanze",
      contributions: [{ farmerId: "manager-1", quantity: "500" }, { farmerId: "member-1", quantity: "250" }],
    });
  });

  test("order members talk in the group's messages", async () => {
    signIn("customer", { id: "buyer-1" });
    const delivered = order({ status: "in_transit", participants: [], myParticipation: { quantity: "1", goodsAmountRwf: "1", transportShareRwf: "1", amountDueRwf: "2", status: "paid" } });
    let messages: unknown[] = [];
    const calls = mockApi({
      [`GET /api/group-orders/${delivered.id}`]: { order: delivered },
      [`GET /api/transport/orders/${delivered.id}`]: { status: 404, body: { error: "x" } },
      [`GET /api/messages/group_order/${delivered.id}`]: () => ({ items: messages }),
      [`POST /api/messages/group_order/${delivered.id}`]: ({ body }) => {
        messages = [{ id: "m1", body: (body as { body: string }).body, author: { id: "buyer-1", fullName: "Test customer", role: "customer" }, createdAt: "2026-12-01T10:00:00Z" }];
        return { status: 201, body: { message: {} } };
      },
      [`GET /api/crops/${listing.id}`]: { listing },
    });
    renderWithProviders(<App />, { path: `/orders/${delivered.id}` });
    await userEvent.type(await screen.findByLabelText("Write a message to the group"), "When will the truck arrive?");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("When will the truck arrive?")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ body: "When will the truck arrive?" });
  });
});
