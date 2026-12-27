import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { order } from "./fixtures";
import { mockApi, renderWithProviders, signIn } from "./helpers";

const participants = [
  { id: "p1", buyer: { id: "buyer-1", fullName: "Kinigi School", district: "Musanze" }, quantity: "100", goodsAmountRwf: "25000", transportShareRwf: "8000", status: "paid", joinedAt: "", paidAt: "" },
];

describe("trust and safety", () => {
  test("after delivery a buyer rates the farmer and driver", async () => {
    signIn("customer", { id: "buyer-1" });
    const delivered = order({ status: "delivered", participants, myParticipation: { quantity: "100", goodsAmountRwf: "25000", transportShareRwf: "8000", amountDueRwf: "33000", status: "paid" } });
    const calls = mockApi({
      [`GET /api/group-orders/${delivered.id}`]: { order: delivered },
      [`GET /api/transport/orders/${delivered.id}`]: { job: { id: "j", status: "delivered", driver: { id: "driver-1", fullName: "Eric Driver", phone: "+250", vehiclePlate: "RAE", vehicleType: "van" } } },
      [`GET /api/trust/orders/${delivered.id}/ratings`]: { items: [] },
      [`POST /api/trust/orders/${delivered.id}/ratings`]: { status: 201, body: { rating: {} } },
    });
    renderWithProviders(<App />, { path: `/orders/${delivered.id}` });
    await screen.findByRole("option", { name: "Eric Driver" });
    await userEvent.selectOptions(screen.getByLabelText("Person"), "farmer-1");
    await userEvent.click(screen.getByRole("radio", { name: "4 out of 5" }));
    await userEvent.type(screen.getByLabelText("Comment (optional)"), "Good potatoes");
    await userEvent.click(screen.getByRole("button", { name: "Send rating" }));
    expect(await screen.findByText("Thanks for your rating.")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ rateeId: "farmer-1", score: 4, comment: "Good potatoes" });
  });

  test("a buyer reports a problem against the farmer", async () => {
    signIn("customer", { id: "buyer-1" });
    const delivered = order({ status: "delivered", participants, myParticipation: { quantity: "100", goodsAmountRwf: "25000", transportShareRwf: "8000", amountDueRwf: "33000", status: "paid" } });
    const calls = mockApi({
      [`GET /api/group-orders/${delivered.id}`]: { order: delivered },
      [`GET /api/transport/orders/${delivered.id}`]: { status: 404, body: { error: "none" } },
      [`GET /api/trust/orders/${delivered.id}/ratings`]: { items: [] },
      [`POST /api/trust/orders/${delivered.id}/disputes`]: { status: 201, body: { dispute: { id: "d1" } } },
    });
    renderWithProviders(<App />, { path: `/orders/${delivered.id}` });
    await userEvent.click(await screen.findByRole("button", { name: "Report a problem" }));
    await userEvent.selectOptions(screen.getByLabelText("What went wrong"), "missing_quantity");
    await userEvent.type(screen.getByLabelText("Describe the problem"), "Only 80 kg arrived instead of 100 kg.");
    await userEvent.selectOptions(screen.getByLabelText("Who is responsible (optional)"), "farmer-1");
    const reportCard = screen.getByRole("heading", { name: "Report a problem" }).closest(".card") as HTMLElement;
    await userEvent.click(within(reportCard).getByRole("button", { name: "Send" }));
    expect(await screen.findByText(/An administrator will review the problem/)).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({
      category: "missing_quantity", description: "Only 80 kg arrived instead of 100 kg.", againstUserId: "farmer-1",
    });
  });

  test("a trust record shows ratings and reviews", async () => {
    signIn("customer");
    mockApi({
      "GET /api/trust/users/farmer-1": {
        user: { id: "farmer-1", fullName: "Jean Habimana", district: "Musanze", role: "farmer", memberSince: "2025-01-01" },
        ratings: { farmer: { count: 3, average: "4.67" } },
        asFarmer: { ordersDelivered: 5, ordersCancelledAfterConfirming: 0 },
        asBuyer: { ordersPaid: 0, ordersLeftUnpaid: 0 },
        asDriver: { deliveries: 0, onTimeDeliveries: 0 },
        disputesUpheldAgainst: 0,
        recentReviews: [{ id: "r1", rater: { id: "b", fullName: "Kinigi School" }, rateeId: "farmer-1", rateeRole: "farmer", score: 5, comment: "Always on time", createdAt: "2026-11-01" }],
      },
    });
    renderWithProviders(<App />, { path: "/people/farmer-1" });
    expect(await screen.findByText("★ 4.7")).toBeInTheDocument();
    expect(screen.getByText("Always on time")).toBeInTheDocument();
    expect(screen.getByText("Orders delivered (as farmer)")).toBeInTheDocument();
  });
});
