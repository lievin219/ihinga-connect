import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { districts, order } from "./fixtures";
import { mockApi, renderWithProviders, signIn } from "./helpers";

function job(overrides: Record<string, unknown> = {}) {
  return {
    id: "44444444-4444-4444-8444-444444444444",
    groupOrderId: order().id,
    status: "open",
    cropName: "Irish potatoes",
    scheduledDate: "2026-12-30",
    weightKg: "400.000",
    distanceKm: "95.0",
    requiresCovered: false,
    driverFeeRwf: "18000",
    pickup: { district: "Musanze", sector: "Kinigi" },
    dropoff: { hubId: "h1", name: "Nyabugogo hub", district: "Nyarugenge", sector: null, address: null },
    timeline: { createdAt: "", assignedAt: null, pickedUpAt: null, deliveredAt: null, cancelledAt: null },
    ...overrides,
  };
}

describe("transport", () => {
  test("unapproved drivers are pointed to their profile", async () => {
    signIn("driver");
    mockApi({
      "GET /api/districts": districts,
      "GET /api/transport/jobs": { status: 403, body: { error: "Your driver profile must be approved before you can take jobs." } },
    });
    renderWithProviders(<App />, { path: "/transport/jobs" });
    expect(await screen.findByText(/must be approved/)).toBeInTheDocument();
  });

  test("a new driver submits their documents for verification", async () => {
    signIn("driver");
    const calls = mockApi({
      "GET /api/districts": districts,
      "GET /api/transport/drivers/me": { status: 404, body: { error: "You have not created a driver profile yet." } },
      "PUT /api/transport/drivers/me": ({ body }) => ({ profile: { ...(body as object), userId: "d", fullName: "D", verificationStatus: "pending", verificationNote: null, reviewedAt: null } }),
    });
    renderWithProviders(<App />, { path: "/transport/profile" });
    await userEvent.type(await screen.findByLabelText("National ID number"), "1199080012345678");
    await userEvent.type(screen.getByLabelText("Driving licence number"), "DL12345");
    await userEvent.type(screen.getByLabelText("Licence expiry date"), "2028-01-01");
    await userEvent.type(screen.getByLabelText("Number plate"), "RAE 123 B");
    await userEvent.type(screen.getByLabelText("Load capacity (kg)"), "1500");
    await userEvent.type(screen.getByLabelText("Insurance policy number"), "SON-778");
    await userEvent.type(screen.getByLabelText("Insurance expiry date"), "2027-06-01");
    await userEvent.click(screen.getByLabelText(/Covered vehicle/));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Profile saved and sent for verification.")).toBeInTheDocument();
    expect(screen.getByText("Pending")).toBeInTheDocument();
    const put = calls.find((c) => c.method === "PUT")!;
    expect(put.body).toMatchObject({ vehicleType: "pickup", capacityKg: "1500", isCovered: true, homeDistrict: "Musanze" });
    expect(put.body).not.toHaveProperty("transportPermitNumber");
  });

  test("a driver accepts a job, confirms pickup with the farmer's code, then delivery", async () => {
    signIn("driver", { id: "driver-1" });
    const driver = { id: "driver-1", fullName: "Eric", phone: "+250788", vehiclePlate: "RAE123B", vehicleType: "pickup" };
    const calls = mockApi({
      "GET /api/transport/jobs/44444444-4444-4444-8444-444444444444": { job: job() },
      "POST /api/transport/jobs/44444444-4444-4444-8444-444444444444/accept": { job: job({ status: "assigned", driver, farmer: { fullName: "Jean", phone: "+250788000111" } }) },
      "POST /api/transport/jobs/44444444-4444-4444-8444-444444444444/pickup": { job: job({ status: "picked_up", driver }) },
      "POST /api/transport/jobs/44444444-4444-4444-8444-444444444444/deliver": { job: job({ status: "delivered", driver }) },
    });
    renderWithProviders(<App />, { path: "/transport/jobs/44444444-4444-4444-8444-444444444444" });
    expect(await screen.findByText("18,000 RWF")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Accept job" }));
    expect(await screen.findByRole("link", { name: /Jean/ })).toHaveAttribute("href", "tel:+250788000111");

    await userEvent.type(screen.getByLabelText("Farmer's pickup code"), "123456");
    await userEvent.click(screen.getByRole("button", { name: "Confirm pickup" }));
    expect(await screen.findByText(/Pickup confirmed/)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Buyer's delivery code"), "654321");
    await userEvent.click(screen.getByRole("button", { name: "Confirm delivery" }));
    expect(await screen.findByText(/Delivery confirmed/)).toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith("/deliver"))!.body).toEqual({ code: "654321" });
  });

  test("the farmer sees the pickup code on a paid order", async () => {
    signIn("farmer", { id: "farmer-1" });
    const ready = order({ status: "ready_for_pickup", participants: [] });
    mockApi({
      [`GET /api/group-orders/${ready.id}`]: { order: ready },
      [`GET /api/transport/orders/${ready.id}`]: { job: job({ pickupCode: "777111" }) },
    });
    renderWithProviders(<App />, { path: `/orders/${ready.id}` });
    await waitFor(() => expect(screen.getByText("777111")).toBeInTheDocument());
    expect(screen.getByText(/Looking for a driver/)).toBeInTheDocument();
  });
});
