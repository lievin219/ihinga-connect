import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { App } from "../src/App";
import { districts, listing } from "./fixtures";
import { mockApi, renderWithProviders, signIn } from "./helpers";

const photo = () => new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])], "maize.jpg", { type: "image/jpeg" });

describe("photos", () => {
  test("a farmer adds a photo to a new listing", async () => {
    signIn("farmer");
    const calls = mockApi({
      "GET /api/districts": districts,
      "POST /api/uploads": { status: 201, body: { upload: { id: "u1", url: "/uploads/abc.jpg" } } },
      "POST /api/crops": ({ body }) => ({ status: 201, body: { listing: { ...listing, ...(body as object) } } }),
      "GET /api/crops/mine": { items: [listing] },
    });
    renderWithProviders(<App />, { path: "/market/new" });
    await userEvent.type(screen.getByLabelText("Crop"), "Maize");
    await userEvent.type(screen.getByLabelText("Quantity"), "50");
    await userEvent.upload(screen.getByLabelText("Add a photo (optional)"), photo());
    expect(await screen.findByRole("img", { name: "Photo" })).toHaveAttribute("src", "/uploads/abc.jpg");
    const upload = calls.find((c) => c.path === "/api/uploads")!;
    expect(upload.body).toEqual({ blobType: "image/jpeg", blobSize: 7 });

    await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls.some((c) => c.path === "/api/crops" && c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.path === "/api/crops")!.body).toMatchObject({ photoUrl: "/uploads/abc.jpg" });
  });

  test("files that are not photos are refused before sending", async () => {
    signIn("farmer");
    const calls = mockApi({ "GET /api/districts": districts });
    renderWithProviders(<App />, { path: "/market/new" });
    const input = screen.getByLabelText("Add a photo (optional)");
    await userEvent.upload(input, new File(["%PDF"], "doc.pdf", { type: "application/pdf" }), { applyAccept: false });
    expect(await screen.findByText("Choose a JPEG, PNG or WebP photo.")).toBeInTheDocument();
    expect(calls.some((c) => c.path === "/api/uploads")).toBe(false);
  });

  test("listing photos are shown to buyers", async () => {
    signIn("customer");
    mockApi({
      [`GET /api/crops/${listing.id}`]: { listing: { ...listing, photoUrl: "/uploads/abc.jpg" } },
      [`GET /api/crops/${listing.id}/contact`]: { contact: { fullName: "Jean", district: "Musanze", phone: null, phoneShared: false } },
    });
    renderWithProviders(<App />, { path: `/market/listings/${listing.id}` });
    expect(await screen.findByRole("img", { name: listing.cropName })).toHaveAttribute("src", "/uploads/abc.jpg");
  });

  test("a failed upload shows the error and the photo can be tried again", async () => {
    signIn("farmer");
    mockApi({
      "GET /api/districts": districts,
      "POST /api/uploads": { status: 400, body: { error: "The file is not a valid image of that type." } },
    });
    renderWithProviders(<App />, { path: "/market/new" });
    await userEvent.upload(screen.getByLabelText("Add a photo (optional)"), photo());
    expect(await screen.findByText("The file is not a valid image of that type.")).toBeInTheDocument();
    expect(screen.getByLabelText("Add a photo (optional)")).toBeEnabled();
  });
});
