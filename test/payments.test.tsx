import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { App } from "../src/App";
import { mockApi, renderWithProviders, signIn } from "./helpers";

test("farmers see what they were paid and buyers what they paid", async () => {
  signIn("farmer");
  mockApi({
    "GET /api/payments/payouts/mine": { items: [{ id: "po1", amountRwf: "100000", kind: "sale_proceeds", purpose: "group_order", referenceId: "o1", status: "succeeded", failureReason: null, createdAt: "2026-12-01T10:00:00Z", completedAt: null }] },
    "GET /api/payments/mine": { items: [] },
  });
  renderWithProviders(<App />, { path: "/payments" });
  expect(await screen.findByText("100,000 RWF")).toBeInTheDocument();
  expect(screen.getByText(/Harvest sale/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "View order" })).toHaveAttribute("href", "/orders/o1");

  await userEvent.click(screen.getByRole("tab", { name: "I paid" }));
  expect(await screen.findByText("No payments yet.")).toBeInTheDocument();
});
