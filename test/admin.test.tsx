import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { listing, order } from "./fixtures";
import { mockApi, renderWithProviders, signIn } from "./helpers";

const overview = {
  activeUsersByRole: { farmer: 120, customer: 15, admin: 1 },
  groupOrdersByStatus: { open: 4, delivered: 9 },
  last30Days: { goodsDeliveredRwf: "450000", transportDeliveredRwf: "60000" },
  escrow: { collectedRwf: 900000, paidOutRwf: 700000, heldRwf: 200000, platformFundedRefundsRwf: 5000 },
  queues: {
    drivers_pending: 2, sellers_pending: 1, disputes_open: 3, counterfeit_reports_open: 0, questions_waiting: 5,
    articles_to_review: 0, payouts_failed: 1, overdue_open_jobs: 0, sms_failed: 7,
  },
};

const driver = {
  userId: "d1", fullName: "Eric Driver", phone: "+250788000111", nationalId: "1199080000000000", licenseNumber: "RW-123",
  licenseExpiresOn: "2028-01-01", insurancePolicyNumber: "INS-9", insuranceExpiresOn: "2027-06-01", transportPermitNumber: null,
  vehiclePlate: "RAB 123 A", vehicleType: "pickup", capacityKg: "1000", isCovered: true, isRefrigerated: false,
  homeDistrict: "Musanze", verificationStatus: "pending", verificationNote: null, createdAt: "2026-12-01T00:00:00Z",
};

describe("admin dashboard", () => {
  test("overview shows queues linked to their pages, escrow and users", async () => {
    signIn("admin");
    mockApi({ "GET /api/admin/overview": overview });
    renderWithProviders(<App />, { path: "/admin" });
    const drivers = await screen.findByRole("link", { name: /Drivers to check/ });
    expect(drivers).toHaveAttribute("href", "/admin/drivers");
    expect(within(drivers).getByText("2")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Failed payouts/ })).toHaveAttribute("href", "/admin/payments");
    expect(screen.getByText("Failed SMS").closest("a")).toBeNull();
    expect(screen.getByText(/200,000/)).toBeInTheDocument();
    expect(screen.getByText("120")).toBeInTheDocument();
  });

  test("only admins can open the dashboard", async () => {
    signIn("government");
    mockApi({});
    renderWithProviders(<App />, { path: "/admin" });
    expect(await screen.findByText("Your account cannot open this page.")).toBeInTheDocument();
  });

  test("approving a driver sends the decision and note", async () => {
    signIn("admin");
    let status = "pending";
    const calls = mockApi({
      "GET /api/transport/drivers": () => ({ items: status === "pending" ? [driver] : [], pagination: {} }),
      "POST /api/transport/drivers/d1/review": () => { status = "approved"; return { profile: { ...driver, verificationStatus: "approved" } }; },
    });
    renderWithProviders(<App />, { path: "/admin/drivers" });
    expect(await screen.findByText("RAB 123 A · Pickup")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Note to the person (optional)"), "Documents checked");
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByText("Nothing waiting.")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ decision: "approved", note: "Documents checked" });
  });

  test("resolving a dispute can refund a paying buyer", async () => {
    signIn("admin");
    const dispute = {
      id: "disp-1", groupOrderId: order().id, cropName: "Irish potatoes", openedBy: { id: "b1", fullName: "Aline Buyer" },
      againstUserId: "farmer-1", category: "quality", description: "Half the sacks were rotten", status: "open",
      resolutionNote: null, refund: null, resolvedAt: null, createdAt: "2026-12-10T00:00:00Z", updatedAt: "2026-12-10T00:00:00Z",
    };
    const participants = [
      { id: "p1", buyer: { id: "b1", fullName: "Aline Buyer", district: "Kigali" }, quantity: "100", goodsAmountRwf: "25000", transportShareRwf: "3000", status: "paid", joinedAt: "", paidAt: "" },
      { id: "p2", buyer: { id: "b2", fullName: "Left Early", district: "Kigali" }, quantity: "50", goodsAmountRwf: "12500", transportShareRwf: null, status: "left", joinedAt: "", paidAt: null },
    ];
    const calls = mockApi({
      "GET /api/trust/disputes": { items: [dispute], pagination: {} },
      [`GET /api/orders/${order().id}`]: { order: order({ status: "delivered", participants }) },
      "POST /api/trust/disputes/disp-1/review": { dispute: { ...dispute, status: "resolved" } },
    });
    renderWithProviders(<App />, { path: "/admin/disputes" });
    expect(await screen.findByText("Half the sacks were rotten")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Decision (sent to both sides)"), "Refund half.");
    await userEvent.click(screen.getByLabelText("Refund a buyer from platform money"));
    const buyer = await screen.findByLabelText("Buyer");
    expect(within(buyer).queryByText(/Left Early/)).toBeNull();
    await userEvent.selectOptions(buyer, "b1");
    await userEvent.type(screen.getByLabelText("Amount (RWF)"), "12500");
    await userEvent.click(screen.getByRole("button", { name: "Resolve" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({
      status: "resolved", note: "Refund half.", refund: { userId: "b1", amountRwf: "12500" },
    });
  });

  test("deactivating a user requires a reason and reloads the list", async () => {
    signIn("admin", { id: "admin-1" });
    let active = true;
    const calls = mockApi({
      "GET /api/admin/users": () => ({
        items: [{ id: "u1", fullName: "Spam Seller", phone: "+250788111222", email: null, district: "Huye", role: "customer", isActive: active, emailVerified: false, hasPassword: true, createdAt: "2026-11-01T00:00:00Z" }],
        pagination: {},
      }),
      "PATCH /api/admin/users/u1": () => { active = false; return { status: 204, body: null }; },
    });
    renderWithProviders(<App />, { path: "/admin/users" });
    await userEvent.click(await screen.findByRole("button", { name: "Deactivate" }));
    await userEvent.type(screen.getByLabelText("Reason"), "Fake listings");
    const card = screen.getByLabelText("Reason").closest("form")!;
    await userEvent.click(within(card).getByRole("button", { name: "Deactivate" }));
    expect(await screen.findByText("Deactivated", { selector: ".badge" })).toBeInTheDocument();
    expect(calls.find((c) => c.method === "PATCH")!.body).toEqual({ isActive: false, reason: "Fake listings" });
  });

  test("failed payouts can be retried", async () => {
    signIn("admin");
    const calls = mockApi({
      "GET /api/admin/payouts": { items: [{ id: "po1", amountRwf: "25000", kind: "sale_proceeds", purpose: "group_order", referenceId: "o1", status: "failed", failureReason: "Wallet not found", createdAt: "2026-12-01T00:00:00Z", completedAt: null, payeeId: "farmer-1", attempts: 3 }], pagination: {} },
      "POST /api/payments/payouts/po1/retry": { payout: {} },
    });
    renderWithProviders(<App />, { path: "/admin/payments" });
    expect(await screen.findByText("Wallet not found")).toBeInTheDocument();
    expect(calls.find((c) => c.path.startsWith("/api/admin/payouts"))!.path).toContain("status=failed");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(calls.some((c) => c.path.endsWith("/retry"))).toBe(true));
  });

  test("admins can hide a listing from its page", async () => {
    signIn("admin");
    const calls = mockApi({
      [`GET /api/crops/${listing.id}`]: { listing },
      [`PATCH /api/admin/listings/${listing.id}`]: { status: 204, body: null },
    });
    renderWithProviders(<App />, { path: `/market/listings/${listing.id}` });
    await userEvent.click(await screen.findByRole("button", { name: "Hide this listing" }));
    await userEvent.type(screen.getByLabelText("Reason"), "Price looks fake");
    await userEvent.click(within(screen.getByLabelText("Reason").closest("form")!).getByRole("button", { name: "Hide this listing" }));
    expect(await screen.findByText("Listing hidden.")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "PATCH")!.body).toEqual({ isAvailable: false, note: "Price looks fake" });
  });

  test("farmers do not see the hide action", async () => {
    signIn("farmer", { id: "someone-else" });
    mockApi({ [`GET /api/crops/${listing.id}`]: { listing } });
    renderWithProviders(<App />, { path: `/market/listings/${listing.id}` });
    await screen.findAllByText(listing.cropName);
    expect(screen.queryByRole("button", { name: "Hide this listing" })).toBeNull();
  });

  test("government staff see anonymous statistics", async () => {
    signIn("government");
    mockApi({
      "GET /api/admin/stats": {
        farmersByDistrict: [{ district: "Musanze", count: 80 }],
        availableByCrop: [{ crop: "Beans", listings: 3, available_kg: "1200" }],
        deliveredLast90DaysByCrop: [],
        counterfeitReportsLast90Days: [{ district: "Huye", status: "confirmed", count: 2 }],
        productChecksLast90Days: { genuine: 40, unknown: 4 },
      },
    });
    renderWithProviders(<App />, { path: "/stats" });
    expect(await screen.findByRole("cell", { name: "Musanze" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "1,200" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Genuine product" })).toBeInTheDocument();
  });
});

describe("driver reliability", () => {
  test("admins see missed pickups when checking drivers", async () => {
    signIn("admin");
    mockApi({
      "GET /api/transport/drivers": {
        items: [{
          userId: "d1", fullName: "Eric Driver", phone: "+250788000111", nationalId: "1", licenseNumber: "RW-1", licenseExpiresOn: "2028-01-01",
          insurancePolicyNumber: "I", insuranceExpiresOn: "2028-01-01", transportPermitNumber: null, vehiclePlate: "RAB 1", vehicleType: "van",
          capacityKg: "800", isCovered: true, isRefrigerated: false, homeDistrict: "Musanze", verificationStatus: "approved", verificationNote: null,
          noShows90Days: 3, createdAt: "2026-12-01T00:00:00Z",
        }],
      },
    });
    renderWithProviders(<App />, { path: "/admin/drivers" });
    await userEvent.selectOptions(await screen.findByLabelText("Status"), "approved");
    expect(await screen.findByText("3 missed or dropped pickups in the last 90 days")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Trust record" })).toHaveAttribute("href", "/people/d1");
  });
});

describe("delivery hubs", () => {
  test("admins see closed hubs and reopen them", async () => {
    signIn("admin");
    let active = false;
    const calls = mockApi({
      "GET /api/districts": { items: [] },
      "GET /api/hubs": () => ({ items: [{ id: "h1", name: "Huye market", district: "Huye", sector: null, address: null, isActive: active }] }),
      "PATCH /api/hubs/h1": ({ body }) => { active = (body as { isActive: boolean }).isActive; return { hub: {} }; },
    });
    renderWithProviders(<App />, { path: "/admin/hubs" });
    expect(await screen.findByText("Closed")).toBeInTheDocument();
    expect(calls.find((c) => c.path.startsWith("/api/hubs"))!.path).toBe("/api/hubs?includeClosed=true");
    await userEvent.click(screen.getByRole("button", { name: "Reopen hub" }));
    expect(await screen.findByRole("button", { name: "Close hub" })).toBeInTheDocument();
    expect(calls.find((c) => c.method === "PATCH")!.body).toEqual({ isActive: true });
  });
});
