import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { listing } from "./fixtures";
import { mockApi, renderWithProviders, signIn } from "./helpers";

const inquiry = {
  id: "inq-1",
  listing: { id: listing.id, cropName: "Irish potatoes", isAvailable: true },
  buyer: { id: "buyer-1", fullName: "Aline Buyer" },
  farmer: { id: "farmer-1", fullName: "Jean Habimana" },
  lastMessageAt: "2026-12-20T10:00:00Z",
  lastMessage: "Are they washed?",
  unread: true,
};

describe("listing questions", () => {
  test("a buyer sees the farmer without a phone and asks a question", async () => {
    signIn("customer", { id: "buyer-1" });
    const calls = mockApi({
      [`GET /api/crops/${listing.id}`]: { listing },
      [`GET /api/crops/${listing.id}/contact`]: { contact: { fullName: "Jean Habimana", district: "Musanze", phone: null, phoneShared: false } },
      "POST /api/inquiries": { status: 201, body: { inquiryId: "inq-1", message: {}, isNew: true } },
    });
    renderWithProviders(<App />, { path: `/market/listings/${listing.id}` });
    expect(await screen.findByText(/phone number is shared after you pay/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /\+250/ })).toBeNull();
    await userEvent.type(screen.getByLabelText("Ask the farmer"), "Are they washed?");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("link", { name: "Open the conversation" })).toHaveAttribute("href", "/inbox/inq-1");
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ listingId: listing.id, body: "Are they washed?" });
  });

  test("after a paid order the phone is shown", async () => {
    signIn("customer");
    mockApi({
      [`GET /api/crops/${listing.id}`]: { listing },
      [`GET /api/crops/${listing.id}/contact`]: { contact: { fullName: "Jean Habimana", district: "Musanze", phone: "+250788000111", phoneShared: true } },
    });
    renderWithProviders(<App />, { path: `/market/listings/${listing.id}` });
    expect(await screen.findByRole("link", { name: "+250788000111" })).toHaveAttribute("href", "tel:+250788000111");
  });

  test("the farmer does not see a contact box on their own listing", async () => {
    signIn("farmer", { id: "farmer-1" });
    const calls = mockApi({ [`GET /api/crops/${listing.id}`]: { listing } });
    renderWithProviders(<App />, { path: `/market/listings/${listing.id}` });
    await screen.findAllByText(listing.cropName);
    expect(screen.queryByLabelText("Ask the farmer")).toBeNull();
    expect(calls.some((c) => c.path.endsWith("/contact"))).toBe(false);
  });

  test("the farmer reads the inbox and replies", async () => {
    signIn("farmer", { id: "farmer-1" });
    let replied = false;
    const calls = mockApi({
      "GET /api/inquiries": { items: [inquiry] },
      "GET /api/inquiries/inq-1": () => ({
        inquiry: { ...inquiry, unread: false },
        messages: [
          { id: "m1", body: "Are they washed? Call […]", contactHidden: true, author: { id: "buyer-1", fullName: "Aline Buyer" }, createdAt: "2026-12-20T10:00:00Z" },
          ...(replied ? [{ id: "m2", body: "Yes, washed.", contactHidden: false, author: { id: "farmer-1", fullName: "Jean Habimana" }, createdAt: "2026-12-20T11:00:00Z" }] : []),
        ],
      }),
      "POST /api/inquiries/inq-1/messages": () => { replied = true; return { status: 201, body: { message: {} } }; },
    });
    renderWithProviders(<App />, { path: "/inbox" });
    expect(await screen.findByText("New")).toBeInTheDocument();
    expect(screen.getByText("With Aline Buyer", { exact: false })).toBeInTheDocument();
    await userEvent.click(screen.getByText("About Irish potatoes"));
    expect(await screen.findByText(/Phone and account numbers are hidden/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Write a message"), "Yes, washed.");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Yes, washed.")).toBeInTheDocument();
    await waitFor(() => expect(calls.find((c) => c.method === "POST")!.body).toEqual({ body: "Yes, washed." }));
  });
});
