import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { notificationLink } from "../src/features/notifications/links";
import { mockApi, renderWithProviders, signIn } from "./helpers";

const items = [
  { id: "n1", type: "group_order.confirmed", title: "Order confirmed", body: "Pay 12,000 RWF.", data: { groupOrderId: "o1" }, read: false, smsStatus: "sent", createdAt: "2026-12-01T08:00:00Z" },
  { id: "n2", type: "welcome", title: "Welcome", body: "Hello.", data: {}, read: true, smsStatus: "not_requested", createdAt: "2026-11-01T08:00:00Z" },
];

describe("notifications", () => {
  test("links follow the ids in the notification", () => {
    expect(notificationLink({ groupOrderId: "o1", transportJobId: "j1" }, "driver")).toBe("/transport/jobs/j1");
    expect(notificationLink({ groupOrderId: "o1", transportJobId: "j1" }, "farmer")).toBe("/orders/o1");
    expect(notificationLink({ questionId: "q1" }, "farmer")).toBe("/advice/questions/q1");
    expect(notificationLink({}, "farmer")).toBeNull();
    expect(notificationLink({ groupOrderId: "o1" }, "driver")).toBe("/transport/jobs");
    expect(notificationLink({ driverUserId: "d1" }, "admin")).toBe("/admin/drivers");
    expect(notificationLink({ inquiryId: "i1", listingId: "l1" }, "farmer")).toBe("/inbox/i1");
    expect(notificationLink({ priceAlertId: "p1", listingId: "l1" }, "customer")).toBe("/market/listings/l1");
    expect(notificationLink({ priceAlertId: "p1" }, "farmer")).toBe("/market/prices");
    expect(notificationLink({ pestAlertId: "a1" }, "farmer")).toBe("/advice/pests");
    expect(notificationLink({ pestReportId: "r1" }, "agronomist")).toBe("/advice/pests/queue");
  });

  test("the bell shows the unread count and the inbox marks everything read", async () => {
    signIn("customer");
    const calls = mockApi({
      "GET /api/notifications": { items, unreadCount: 1 },
      "POST /api/notifications/read-all": { status: 204, body: null },
    });
    renderWithProviders(<App />, { path: "/notifications" });
    expect(await screen.findByRole("link", { name: "Notifications (1 unread)" })).toBeInTheDocument();
    expect(await screen.findByText("Order confirmed")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open" })).toHaveAttribute("href", "/orders/o1");

    await userEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
    await waitFor(() => expect(calls.some((c) => c.path === "/api/notifications/read-all")).toBe(true));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Mark all as read" })).not.toBeInTheDocument());
  });
});
